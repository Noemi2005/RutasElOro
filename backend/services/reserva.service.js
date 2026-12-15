const { pool } = require('../config/db');
const reservaModel = require('../models/reserva.model');
const salidaModel = require('../models/salida.model');
const { AppError } = require('../middlewares/error.middleware');

async function crearReserva({ salidaId, visitanteId, cantidadCupos, idempotencyKey }) {
  const cupos = Number(cantidadCupos);
  if (!salidaId || !Number.isInteger(cupos) || cupos <= 0) {
    throw new AppError('Salida y cantidad de cupos (entero positivo) son obligatorios', 400);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Verificar idempotencia primero
    if (idempotencyKey) {
      const existingRes = await client.query(
        `SELECT * FROM reservas WHERE idempotency_key = $1`,
        [idempotencyKey]
      );
      if (existingRes.rows.length > 0) {
        const existing = existingRes.rows[0];
        if (existing.visitante_id !== visitanteId) {
          throw new AppError('Clave de idempotencia ya utilizada por otro usuario', 409);
        }
        await client.query('COMMIT');
        return { reserva: existing, idempotent: true };
      }
    }

    // 2. Bloquear fila de la salida para evitar condición de carrera (FOR UPDATE)
    const salidaRes = await client.query(
      `SELECT s.*, d.estado AS destino_estado
       FROM salidas s
       JOIN destinos d ON d.id = s.destino_id
       WHERE s.id = $1
       FOR UPDATE OF s`,
      [salidaId]
    );

    if (salidaRes.rows.length === 0) {
      throw new AppError('Salida no encontrada', 404);
    }

    const salida = salidaRes.rows[0];
    if (salida.destino_estado !== 'PUBLICADO') {
      throw new AppError('Solo se pueden reservar salidas de destinos publicados', 409);
    }

    if (new Date() >= new Date(salida.fecha_cierre_reservas)) {
      throw new AppError('El plazo de reservas para esta salida ya cerró', 409);
    }

    if (salida.cupos_disponibles < cupos) {
      throw new AppError(
        `No hay cupos suficientes. Disponibles: ${salida.cupos_disponibles}`,
        409,
        'SIN_CUPOS'
      );
    }

    // 3. Descontar cupos de forma atómica
    await client.query(
      `UPDATE salidas
       SET cupos_disponibles = cupos_disponibles - $2
       WHERE id = $1`,
      [salidaId, cupos]
    );

    // 4. Crear la reserva
    const insertRes = await client.query(
      `INSERT INTO reservas (salida_id, visitante_id, cantidad_cupos, estado, idempotency_key)
       VALUES ($1, $2, $3, 'CONFIRMADA', $4)
       RETURNING *`,
      [salidaId, visitanteId, cupos, idempotencyKey || null]
    );

    await client.query('COMMIT');
    return { reserva: insertRes.rows[0], idempotent: false };
  } catch (err) {
    await client.query('ROLLBACK');
    // Manejar condición de carrera en idempotency_key simultánea
    if (err && err.code === '23505' && idempotencyKey) {
      const existing = await pool.query(
        `SELECT * FROM reservas WHERE idempotency_key = $1 AND visitante_id = $2`,
        [idempotencyKey, visitanteId]
      );
      if (existing.rows.length > 0) {
        return { reserva: existing.rows[0], idempotent: true };
      }
    }
    throw err;
  } finally {
    client.release();
  }
}

async function cancelarReserva({ reservaId, visitanteId }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Bloquear reserva y su salida
    const resQuery = await client.query(
      `SELECT r.*, s.fecha_cierre_reservas
       FROM reservas r
       JOIN salidas s ON s.id = r.salida_id
       WHERE r.id = $1
       FOR UPDATE OF r`,
      [reservaId]
    );

    if (resQuery.rows.length === 0) {
      throw new AppError('Reserva no encontrada', 404);
    }

    const reserva = resQuery.rows[0];
    if (reserva.visitante_id !== visitanteId) {
      throw new AppError('No tiene permisos para cancelar esta reserva', 403);
    }

    // Idempotencia: si ya fue cancelada, devolver el mismo resultado sin liberar cupos otra vez
    if (reserva.estado === 'CANCELADA') {
      await client.query('COMMIT');
      return { reserva, alreadyCanceled: true };
    }

    if (reserva.estado !== 'CONFIRMADA') {
      throw new AppError('Solo se pueden cancelar reservas en estado CONFIRMADA', 409);
    }

    if (new Date() >= new Date(reserva.fecha_cierre_reservas)) {
      throw new AppError('No es posible cancelar después de la hora de cierre de reservas', 409);
    }

    // Bloquear salida y liberar cupos una sola vez
    await client.query(
      `UPDATE salidas
       SET cupos_disponibles = cupos_disponibles + $2
       WHERE id = $1`,
      [reserva.salida_id, reserva.cantidad_cupos]
    );

    const updatedRes = await client.query(
      `UPDATE reservas
       SET estado = 'CANCELADA', cancelada_en = NOW()
       WHERE id = $1
       RETURNING *`,
      [reservaId]
    );

    await client.query('COMMIT');
    return { reserva: updatedRes.rows[0], alreadyCanceled: false };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function marcarAsistencia({ reservaId, operadorId }) {
  const reserva = await reservaModel.findById(reservaId);
  if (!reserva) {
    throw new AppError('Reserva no encontrada', 404);
  }
  if (reserva.operador_id !== operadorId) {
    throw new AppError('Solo el operador dueño de la salida puede registrar asistencia', 403);
  }
  if (reserva.estado === 'ASISTIDA') {
    return reserva;
  }
  if (reserva.estado !== 'CONFIRMADA') {
    throw new AppError('Solo se puede registrar asistencia de una reserva CONFIRMADA', 409);
  }
  if (new Date() < new Date(reserva.fecha_salida)) {
    throw new AppError('La asistencia solo puede registrarse después de iniciar la salida', 409);
  }

  const { rows } = await pool.query(
    `UPDATE reservas
     SET estado = 'ASISTIDA', asistida_en = NOW()
     WHERE id = $1
     RETURNING *`,
    [reservaId]
  );
  return rows[0];
}

async function listMisReservas(visitanteId) {
  return reservaModel.findByVisitante(visitanteId);
}

async function listReservasBySalida(salidaId, operadorId) {
  const salida = await salidaModel.findById(salidaId);
  if (!salida) {
    throw new AppError('Salida no encontrada', 404);
  }
  if (salida.operador_id !== operadorId) {
    throw new AppError('No tiene permisos para ver las reservas de esta salida', 403);
  }
  return reservaModel.findBySalida(salidaId);
}

module.exports = {
  crearReserva,
  cancelarReserva,
  marcarAsistencia,
  listMisReservas,
  listReservasBySalida,
};

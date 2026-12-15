const resenaModel = require('../models/resena.model');
const reservaModel = require('../models/reserva.model');
const { AppError } = require('../middlewares/error.middleware');

async function crearResena({ reservaId, visitanteId, calificacion, comentario, idempotencyKey }) {
  const cal = Number(calificacion);
  if (!reservaId || !Number.isInteger(cal) || cal < 1 || cal > 5 || !comentario || !comentario.trim()) {
    throw new AppError('Reserva, calificación (1 a 5) y comentario son obligatorios', 400);
  }

  // 1. Idempotencia por clave de borrador offline
  if (idempotencyKey) {
    const existingByKey = await resenaModel.findByIdempotencyKey(idempotencyKey);
    if (existingByKey) {
      if (existingByKey.visitante_id !== visitanteId) {
        throw new AppError('Clave de idempotencia pertenece a otro usuario', 409);
      }
      return { resena: existingByKey, idempotent: true };
    }
  }

  // 2. Validar reserva y elegibilidad
  const reserva = await reservaModel.findById(reservaId);
  if (!reserva) {
    throw new AppError('Reserva no encontrada', 404);
  }
  if (reserva.visitante_id !== visitanteId) {
    throw new AppError('No puede reseñar una reserva que no le pertenece', 403);
  }
  if (reserva.estado !== 'ASISTIDA') {
    throw new AppError(
      'Solo puede enviar una reseña después de que el operador registre su asistencia',
      409,
      'NO_ELEGIBLE'
    );
  }

  // 3. Evitar duplicados por reserva
  const existingByReserva = await resenaModel.findByReservaId(reservaId);
  if (existingByReserva) {
    if (idempotencyKey && existingByReserva.idempotency_key === idempotencyKey) {
      return { resena: existingByReserva, idempotent: true };
    }
    throw new AppError('Ya existe una reseña registrada para esta reserva', 409, 'DUPLICADA');
  }

  const created = await resenaModel.create({
    reservaId,
    destinoId: reserva.destino_id,
    visitanteId,
    calificacion: cal,
    comentario: comentario.trim(),
    idempotencyKey: idempotencyKey || null,
  });

  return { resena: created, idempotent: false };
}

async function editarResena({ resenaId, visitanteId, calificacion, comentario }) {
  const cal = Number(calificacion);
  if (!Number.isInteger(cal) || cal < 1 || cal > 5 || !comentario || !comentario.trim()) {
    throw new AppError('Calificación (1 a 5) y comentario son obligatorios', 400);
  }

  const resena = await resenaModel.findById(resenaId);
  if (!resena) {
    throw new AppError('Reseña no encontrada', 404);
  }
  if (resena.visitante_id !== visitanteId) {
    throw new AppError('No tiene permisos para editar esta reseña', 403);
  }
  if (!resena.visible) {
    throw new AppError('No se puede editar una reseña ocultada por moderación', 409);
  }

  return resenaModel.update(resenaId, { calificacion: cal, comentario: comentario.trim() });
}

async function ocultarResena({ resenaId, adminId, motivo }) {
  if (!motivo || !motivo.trim()) {
    throw new AppError('Debe indicar un motivo para ocultar la reseña', 400);
  }
  const resena = await resenaModel.findById(resenaId);
  if (!resena) {
    throw new AppError('Reseña no encontrada', 404);
  }
  return resenaModel.ocultar(resenaId, { actorId: adminId, motivo: motivo.trim() });
}

async function listForAdmin() {
  return resenaModel.findAllForAdmin();
}

module.exports = {
  crearResena,
  editarResena,
  ocultarResena,
  listForAdmin,
};

const db = require('../config/db');

async function findByVisitante(visitanteId) {
  const { rows } = await db.query(
    `SELECT
      r.id, r.salida_id, r.visitante_id, r.cantidad_cupos, r.estado,
      r.idempotency_key, r.cancelada_en, r.asistida_en, r.created_at,
      s.fecha_salida, s.fecha_cierre_reservas, s.capacidad_total, s.cupos_disponibles,
      d.id AS destino_id, d.titulo AS destino_titulo, d.canton AS destino_canton, d.imagen_url AS destino_imagen_url,
      res.id AS resena_id, res.calificacion AS resena_calificacion, res.comentario AS resena_comentario, res.visible AS resena_visible
    FROM reservas r
    JOIN salidas s ON s.id = r.salida_id
    JOIN destinos d ON d.id = s.destino_id
    LEFT JOIN resenas res ON res.reserva_id = r.id
    WHERE r.visitante_id = $1
    ORDER BY r.created_at DESC`,
    [visitanteId]
  );
  return rows;
}

async function findBySalida(salidaId) {
  const { rows } = await db.query(
    `SELECT
      r.id, r.salida_id, r.visitante_id, r.cantidad_cupos, r.estado,
      r.cancelada_en, r.asistida_en, r.created_at,
      u.nombre AS visitante_nombre, u.email AS visitante_email
    FROM reservas r
    JOIN usuarios u ON u.id = r.visitante_id
    WHERE r.salida_id = $1
    ORDER BY r.created_at ASC`,
    [salidaId]
  );
  return rows;
}

async function findById(id) {
  const { rows } = await db.query(
    `SELECT
      r.id, r.salida_id, r.visitante_id, r.cantidad_cupos, r.estado,
      r.idempotency_key, r.cancelada_en, r.asistida_en, r.created_at,
      s.fecha_salida, s.fecha_cierre_reservas, s.destino_id,
      d.operador_id, d.titulo AS destino_titulo
    FROM reservas r
    JOIN salidas s ON s.id = r.salida_id
    JOIN destinos d ON d.id = s.destino_id
    WHERE r.id = $1`,
    [id]
  );
  return rows[0] || null;
}

module.exports = {
  findByVisitante,
  findBySalida,
  findById,
};

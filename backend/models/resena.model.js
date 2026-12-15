const db = require('../config/db');

async function findVisibleByDestino(destinoId) {
  const { rows } = await db.query(
    `SELECT
      r.id, r.reserva_id, r.destino_id, r.visitante_id,
      r.calificacion, r.comentario, r.visible, r.created_at, r.updated_at,
      u.nombre AS visitante_nombre
    FROM resenas r
    JOIN usuarios u ON u.id = r.visitante_id
    WHERE r.destino_id = $1 AND r.visible = TRUE
    ORDER BY r.created_at DESC`,
    [destinoId]
  );
  return rows;
}

async function findAllForAdmin() {
  const { rows } = await db.query(
    `SELECT
      r.id, r.reserva_id, r.destino_id, r.visitante_id,
      r.calificacion, r.comentario, r.visible, r.motivo_ocultamiento,
      r.ocultada_por, r.ocultada_en, r.created_at, r.updated_at,
      u.nombre AS visitante_nombre, u.email AS visitante_email,
      d.titulo AS destino_titulo, d.canton AS destino_canton
    FROM resenas r
    JOIN usuarios u ON u.id = r.visitante_id
    JOIN destinos d ON d.id = r.destino_id
    ORDER BY r.created_at DESC`
  );
  return rows;
}

async function findById(id) {
  const { rows } = await db.query(
    `SELECT
      r.id, r.reserva_id, r.destino_id, r.visitante_id,
      r.calificacion, r.comentario, r.idempotency_key, r.visible,
      r.motivo_ocultamiento, r.ocultada_por, r.ocultada_en,
      r.created_at, r.updated_at
    FROM resenas r
    WHERE r.id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function findByIdempotencyKey(idempotencyKey) {
  const { rows } = await db.query(
    `SELECT * FROM resenas WHERE idempotency_key = $1`,
    [idempotencyKey]
  );
  return rows[0] || null;
}

async function findByReservaId(reservaId) {
  const { rows } = await db.query(
    `SELECT * FROM resenas WHERE reserva_id = $1`,
    [reservaId]
  );
  return rows[0] || null;
}

async function create({ reservaId, destinoId, visitanteId, calificacion, comentario, idempotencyKey }) {
  const { rows } = await db.query(
    `INSERT INTO resenas (reserva_id, destino_id, visitante_id, calificacion, comentario, idempotency_key)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [reservaId, destinoId, visitanteId, calificacion, comentario, idempotencyKey]
  );
  return rows[0];
}

async function update(id, { calificacion, comentario }) {
  const { rows } = await db.query(
    `UPDATE resenas
     SET calificacion = $2,
         comentario = $3,
         updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [id, calificacion, comentario]
  );
  return rows[0] || null;
}

async function ocultar(id, { actorId, motivo }) {
  const { rows } = await db.query(
    `UPDATE resenas
     SET visible = FALSE,
         motivo_ocultamiento = $2,
         ocultada_por = $3,
         ocultada_en = NOW(),
         updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [id, motivo, actorId]
  );
  if (rows[0]) {
    await db.query(
      `INSERT INTO historial_moderacion (entidad, entidad_id, accion, actor_id, motivo)
       VALUES ('RESENA', $1, 'OCULTAR', $2, $3)`,
      [id, actorId, motivo]
    );
  }
  return rows[0] || null;
}

module.exports = {
  findVisibleByDestino,
  findAllForAdmin,
  findById,
  findByIdempotencyKey,
  findByReservaId,
  create,
  update,
  ocultar,
};

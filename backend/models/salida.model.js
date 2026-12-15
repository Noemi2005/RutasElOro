const db = require('../config/db');

async function findByDestino(destinoId, onlyUpcoming = false) {
  const filter = onlyUpcoming ? 'AND s.fecha_salida >= NOW()' : '';
  const { rows } = await db.query(
    `SELECT
      s.id, s.destino_id, s.fecha_salida, s.fecha_cierre_reservas,
      s.capacidad_total, s.cupos_disponibles, s.created_at,
      (SELECT COUNT(*)::int FROM reservas r WHERE r.salida_id = s.id AND r.estado IN ('CONFIRMADA', 'ASISTIDA')) AS reservas_activas
    FROM salidas s
    WHERE s.destino_id = $1 ${filter}
    ORDER BY s.fecha_salida ASC`,
    [destinoId]
  );
  return rows;
}

async function findById(id) {
  const { rows } = await db.query(
    `SELECT
      s.id, s.destino_id, s.fecha_salida, s.fecha_cierre_reservas,
      s.capacidad_total, s.cupos_disponibles, s.created_at,
      d.operador_id, d.estado AS destino_estado, d.titulo AS destino_titulo
    FROM salidas s
    JOIN destinos d ON d.id = s.destino_id
    WHERE s.id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function countActiveReservations(salidaId) {
  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS total
     FROM reservas
     WHERE salida_id = $1 AND estado IN ('CONFIRMADA', 'ASISTIDA')`,
    [salidaId]
  );
  return rows[0].total;
}

async function create({ destinoId, fechaSalida, fechaCierreReservas, capacidadTotal }) {
  const { rows } = await db.query(
    `INSERT INTO salidas (destino_id, fecha_salida, fecha_cierre_reservas, capacidad_total, cupos_disponibles)
     VALUES ($1, $2, $3, $4, $4)
     RETURNING id, destino_id, fecha_salida, fecha_cierre_reservas, capacidad_total, cupos_disponibles, created_at`,
    [destinoId, fechaSalida, fechaCierreReservas, capacidadTotal]
  );
  return rows[0];
}

async function update(id, { fechaSalida, fechaCierreReservas, capacidadTotal }) {
  const { rows } = await db.query(
    `UPDATE salidas
     SET fecha_salida = COALESCE($2, fecha_salida),
         fecha_cierre_reservas = COALESCE($3, fecha_cierre_reservas),
         capacidad_total = COALESCE($4, capacidad_total),
         cupos_disponibles = CASE WHEN $4 IS NOT NULL THEN $4 ELSE cupos_disponibles END
     WHERE id = $1
     RETURNING id, destino_id, fecha_salida, fecha_cierre_reservas, capacidad_total, cupos_disponibles, created_at`,
    [id, fechaSalida, fechaCierreReservas, capacidadTotal]
  );
  return rows[0] || null;
}

module.exports = {
  findByDestino,
  findById,
  countActiveReservations,
  create,
  update,
};

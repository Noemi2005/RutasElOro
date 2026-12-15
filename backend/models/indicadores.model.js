const db = require('../config/db');

async function getIndicadores({ canton, fechaDesde, fechaHasta }) {
  const conditions = [];
  const params = [];

  if (canton) {
    params.push(canton);
    conditions.push(`LOWER(d.canton) = LOWER($${params.length})`);
  }
  if (fechaDesde) {
    params.push(fechaDesde);
    conditions.push(`s.fecha_salida >= $${params.length}::timestamptz`);
  }
  if (fechaHasta) {
    params.push(fechaHasta);
    conditions.push(`s.fecha_salida <= $${params.length}::timestamptz`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Capacidad total y cantidad de salidas filtradas
  const salidasRes = await db.query(
    `SELECT
      COUNT(s.id)::int AS total_salidas,
      COALESCE(SUM(s.capacidad_total), 0)::int AS capacidad_total
    FROM salidas s
    JOIN destinos d ON d.id = s.destino_id
    ${whereClause}`,
    params
  );

  // Reservas por estado y cupos confirmados/asistidos en salidas filtradas
  const reservasRes = await db.query(
    `SELECT
      r.estado,
      COUNT(r.id)::int AS total_reservas,
      COALESCE(SUM(r.cantidad_cupos), 0)::int AS total_cupos
    FROM reservas r
    JOIN salidas s ON s.id = r.salida_id
    JOIN destinos d ON d.id = s.destino_id
    ${whereClause}
    GROUP BY r.estado`,
    params
  );

  // Calificación promedio de reseñas visibles asociadas a salidas filtradas
  const resenasRes = await db.query(
    `SELECT
      COUNT(res.id)::int AS total_resenas_visibles,
      AVG(res.calificacion)::float AS promedio_calificacion
    FROM resenas res
    JOIN reservas r ON r.id = res.reserva_id
    JOIN salidas s ON s.id = r.salida_id
    JOIN destinos d ON d.id = s.destino_id
    ${whereClause ? `${whereClause} AND res.visible = TRUE` : 'WHERE res.visible = TRUE'}`,
    params
  );

  // Ocupación desglosada por cantón (para gráficos 2D con Chart.js)
  const porCantonRes = await db.query(
    `SELECT
      d.canton,
      COALESCE(SUM(s.capacidad_total), 0)::int AS capacidad_total,
      COALESCE(SUM(
        (SELECT COALESCE(SUM(r.cantidad_cupos), 0)
         FROM reservas r
         WHERE r.salida_id = s.id AND r.estado IN ('CONFIRMADA', 'ASISTIDA'))
      ), 0)::int AS cupos_ocupados
    FROM salidas s
    JOIN destinos d ON d.id = s.destino_id
    ${whereClause}
    GROUP BY d.canton
    ORDER BY d.canton ASC`,
    params
  );

  return {
    salidas: salidasRes.rows[0],
    reservasPorEstadoRows: reservasRes.rows,
    resenas: resenasRes.rows[0],
    porCanton: porCantonRes.rows,
  };
}

module.exports = { getIndicadores };

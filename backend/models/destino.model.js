const db = require('../config/db');

async function findPublishedPaginated({ page = 1, limit = 10, canton, categoriaId, q }) {
  const conditions = [`d.estado = 'PUBLICADO'`];
  const params = [];

  if (canton) {
    params.push(canton);
    conditions.push(`LOWER(d.canton) = LOWER($${params.length})`);
  }
  if (categoriaId) {
    params.push(Number(categoriaId));
    conditions.push(`d.categoria_id = $${params.length}`);
  }
  if (q) {
    params.push(`%${q.trim()}%`);
    conditions.push(`(d.titulo ILIKE $${params.length} OR d.descripcion ILIKE $${params.length} OR d.canton ILIKE $${params.length})`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const offset = (page - 1) * limit;

  const countQuery = `SELECT COUNT(*)::int AS total FROM destinos d ${whereClause}`;
  const countRes = await db.query(countQuery, params);
  const total = countRes.rows[0].total;

  params.push(limit, offset);
  const dataQuery = `
    SELECT
      d.id, d.operador_id, d.categoria_id, d.titulo, d.descripcion, d.canton,
      d.imagen_url, d.imagenes, d.latitud::float AS latitud, d.longitud::float AS longitud,
      d.estado, d.created_at, d.updated_at,
      c.nombre AS categoria_nombre, c.icono AS categoria_icono,
      u.nombre AS operador_nombre,
      (SELECT COUNT(*)::int FROM salidas s WHERE s.destino_id = d.id AND s.fecha_salida >= NOW()) AS proximas_salidas,
      (SELECT ROUND(AVG(r.calificacion)::numeric, 2)::float FROM resenas r WHERE r.destino_id = d.id AND r.visible = TRUE) AS calificacion_promedio
    FROM destinos d
    JOIN categorias c ON c.id = d.categoria_id
    JOIN usuarios u ON u.id = d.operador_id
    ${whereClause}
    ORDER BY d.created_at DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
  `;
  const { rows } = await db.query(dataQuery, params);

  return {
    items: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function findById(id) {
  const { rows } = await db.query(
    `SELECT
      d.id, d.operador_id, d.categoria_id, d.titulo, d.descripcion, d.canton,
      d.imagen_url, d.imagenes, d.latitud::float AS latitud, d.longitud::float AS longitud,
      d.estado, d.motivo_revision, d.revisado_por, d.revisado_en,
      d.created_at, d.updated_at,
      c.nombre AS categoria_nombre, c.icono AS categoria_icono,
      u.nombre AS operador_nombre
    FROM destinos d
    JOIN categorias c ON c.id = d.categoria_id
    JOIN usuarios u ON u.id = d.operador_id
    WHERE d.id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function findByOperador(operadorId) {
  const { rows } = await db.query(
    `SELECT
      d.id, d.operador_id, d.categoria_id, d.titulo, d.descripcion, d.canton,
      d.imagen_url, d.imagenes, d.latitud::float AS latitud, d.longitud::float AS longitud,
      d.estado, d.motivo_revision, d.revisado_por, d.revisado_en,
      d.created_at, d.updated_at,
      c.nombre AS categoria_nombre, c.icono AS categoria_icono
    FROM destinos d
    JOIN categorias c ON c.id = d.categoria_id
    WHERE d.operador_id = $1
    ORDER BY d.updated_at DESC`,
    [operadorId]
  );
  return rows;
}

async function findForAdmin({ estado }) {
  const params = [];
  let where = '';
  if (estado) {
    params.push(estado);
    where = `WHERE d.estado = $1`;
  }
  const { rows } = await db.query(
    `SELECT
      d.id, d.operador_id, d.categoria_id, d.titulo, d.descripcion, d.canton,
      d.imagen_url, d.imagenes, d.latitud::float AS latitud, d.longitud::float AS longitud,
      d.estado, d.motivo_revision, d.revisado_por, d.revisado_en,
      d.created_at, d.updated_at,
      c.nombre AS categoria_nombre,
      u.nombre AS operador_nombre, u.email AS operador_email
    FROM destinos d
    JOIN categorias c ON c.id = d.categoria_id
    JOIN usuarios u ON u.id = d.operador_id
    ${where}
    ORDER BY d.updated_at DESC`,
    params
  );
  return rows;
}

async function create({ operadorId, categoriaId, titulo, descripcion, canton, imagenUrl, imagenes, latitud, longitud }) {
  const { rows } = await db.query(
    `INSERT INTO destinos (operador_id, categoria_id, titulo, descripcion, canton, imagen_url, imagenes, latitud, longitud, estado)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, 'BORRADOR')
     RETURNING id, operador_id, categoria_id, titulo, descripcion, canton, imagen_url, imagenes, latitud::float AS latitud, longitud::float AS longitud, estado, created_at, updated_at`,
    [operadorId, categoriaId, titulo, descripcion, canton, imagenUrl, JSON.stringify(imagenes), latitud, longitud]
  );
  return rows[0];
}

async function update(id, { categoriaId, titulo, descripcion, canton, imagenUrl, imagenes, latitud, longitud }) {
  const { rows } = await db.query(
    `UPDATE destinos
     SET categoria_id = COALESCE($2, categoria_id),
         titulo = COALESCE($3, titulo),
         descripcion = COALESCE($4, descripcion),
         canton = COALESCE($5, canton),
         imagen_url = COALESCE($6, imagen_url),
         imagenes = COALESCE($7::jsonb, imagenes),
         latitud = COALESCE($8, latitud),
         longitud = COALESCE($9, longitud),
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, operador_id, categoria_id, titulo, descripcion, canton, imagen_url, imagenes, latitud::float AS latitud, longitud::float AS longitud, estado, motivo_revision, revisado_por, revisado_en, created_at, updated_at`,
    [id, categoriaId, titulo, descripcion, canton, imagenUrl, imagenes ? JSON.stringify(imagenes) : null, latitud, longitud]
  );
  return rows[0] || null;
}

async function updateEstado(id, { estado, motivoRevision = null, revisadoPor = null }) {
  const { rows } = await db.query(
    `UPDATE destinos
     SET estado = $2,
         motivo_revision = $3,
         revisado_por = $4::uuid,
         revisado_en = CASE WHEN $4::uuid IS NOT NULL THEN NOW() ELSE revisado_en END,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, operador_id, categoria_id, titulo, descripcion, canton, imagen_url, imagenes, latitud::float AS latitud, longitud::float AS longitud, estado, motivo_revision, revisado_por, revisado_en, created_at, updated_at`,
    [id, estado, motivoRevision, revisadoPor]
  );
  return rows[0] || null;
}

async function registrarModeracion({ entidadId, accion, actorId, motivo }) {
  await db.query(
    `INSERT INTO historial_moderacion (entidad, entidad_id, accion, actor_id, motivo)
     VALUES ('DESTINO', $1, $2, $3, $4)`,
    [entidadId, accion, actorId, motivo]
  );
}

async function findCantones() {
  const { rows } = await db.query(
    `SELECT DISTINCT canton FROM destinos ORDER BY canton ASC`
  );
  return rows.map((r) => r.canton);
}

module.exports = {
  findPublishedPaginated,
  findById,
  findByOperador,
  findForAdmin,
  create,
  update,
  updateEstado,
  registrarModeracion,
  findCantones,
};

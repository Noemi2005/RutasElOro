const db = require('../config/db');

async function findAll() {
  const { rows } = await db.query('SELECT id, nombre, icono FROM categorias ORDER BY nombre ASC');
  return rows;
}

async function findById(id) {
  const { rows } = await db.query('SELECT id, nombre, icono FROM categorias WHERE id = $1', [id]);
  return rows[0] || null;
}

module.exports = { findAll, findById };

const db = require('../config/db');

async function findByEmail(email) {
  const { rows } = await db.query(
    'SELECT id, nombre, email, password_hash, rol, created_at FROM usuarios WHERE LOWER(email) = LOWER($1)',
    [email]
  );
  return rows[0] || null;
}

async function findById(id) {
  const { rows } = await db.query(
    'SELECT id, nombre, email, rol, created_at FROM usuarios WHERE id = $1',
    [id]
  );
  return rows[0] || null;
}

async function create({ nombre, email, passwordHash, rol = 'VISITANTE' }) {
  const { rows } = await db.query(
    `INSERT INTO usuarios (nombre, email, password_hash, rol)
     VALUES ($1, LOWER($2), $3, $4)
     RETURNING id, nombre, email, rol, created_at`,
    [nombre, email, passwordHash, rol]
  );
  return rows[0];
}

module.exports = { findByEmail, findById, create };

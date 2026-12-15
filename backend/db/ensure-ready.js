const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const { seed } = require('./seed');

/**
 * Crea las tablas si no existen y ejecuta el seed inicial únicamente
 * cuando la tabla `usuarios` está vacía (útil en despliegues como Render Free).
 */
async function ensureDatabaseReady() {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await db.query(schemaSql);
  const res = await db.query('SELECT COUNT(*)::int AS total FROM usuarios');
  if (res.rows[0].total === 0) {
    console.log('Base de datos vacía detectada; ejecutando seed inicial...');
    await seed();
  }
}

module.exports = { ensureDatabaseReady };

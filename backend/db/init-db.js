const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function ensureDatabase() {
  const dbUrl = new URL(process.env.DATABASE_URL);
  const targetDb = dbUrl.pathname.replace(/^\//, '');
  dbUrl.pathname = '/postgres';

  const client = new Client({ connectionString: dbUrl.toString() });
  await client.connect();
  try {
    const res = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [targetDb]);
    if (res.rowCount === 0) {
      await client.query(`CREATE DATABASE "${targetDb}"`);
      console.log(`Base de datos "${targetDb}" creada.`);
    } else {
      console.log(`Base de datos "${targetDb}" ya existe.`);
    }
  } finally {
    await client.end();
  }
}

ensureDatabase().catch((err) => {
  console.error('No se pudo verificar/crear la base de datos:', err.message);
  process.exit(1);
});

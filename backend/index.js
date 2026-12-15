const app = require('./app');
const { ensureDatabaseReady } = require('./db/ensure-ready');

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    await ensureDatabaseReady();
  } catch (err) {
    console.error('Advertencia inicializando esquema/seed de PostgreSQL:', err.message);
  }

  app.listen(PORT, () => {
    console.log(`API Rutas de El Oro escuchando en http://localhost:${PORT}`);
    console.log(`Documentación OpenAPI disponible en http://localhost:${PORT}/api-docs`);
  });
}

start();

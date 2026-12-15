const app = require('./app');
const { ensureDatabaseReady } = require('./db/ensure-ready');

const PORT = process.env.PORT || 3000;

async function start() {
  // El servidor arranca primero: si la base tarda o falla, /api/health sigue
  // respondiendo y Render no reinicia el servicio por timeout.
  app.listen(PORT, () => {
    console.log(`API Rutas de El Oro escuchando en http://localhost:${PORT}`);
    console.log(`Documentación OpenAPI disponible en http://localhost:${PORT}/api-docs`);
  });

  try {
    await ensureDatabaseReady();
    console.log('Esquema y datos semilla verificados.');
  } catch (err) {
    console.error('Advertencia inicializando esquema/seed de PostgreSQL:', err.message);
  }
}

start();

const express = require('express');
const cors = require('cors');
const path = require('path');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
require('dotenv').config();

const authRoutes = require('./routes/auth.routes');
const destinoRoutes = require('./routes/destino.routes');
const salidaRoutes = require('./routes/salida.routes');
const reservaRoutes = require('./routes/reserva.routes');
const resenaRoutes = require('./routes/resena.routes');
const indicadoresRoutes = require('./routes/indicadores.routes');
const { errorHandler } = require('./middlewares/error.middleware');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'rutas-el-oro-api',
    health: '/api/health',
    docs: '/api-docs',
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'rutas-el-oro-api' });
});

// Diagnóstico de la conexión a PostgreSQL (útil en Render para ver el motivo real)
app.get('/api/health/db', async (_req, res) => {
  try {
    const { rows } = await require('./config/db').query('SELECT COUNT(*)::int AS total FROM usuarios');
    res.json({ status: 'ok', usuarios: rows[0].total });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      code: err.code || 'UNKNOWN',
      message: (err.message || 'Error desconocido').slice(0, 160),
    });
  }
});

// Documentación OpenAPI
try {
  const swaggerDocument = YAML.load(path.join(__dirname, 'docs', 'openapi.yaml'));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
} catch (err) {
  console.warn('No se pudo cargar openapi.yaml:', err.message);
}

app.use('/api/auth', authRoutes);
app.use('/api', destinoRoutes);
app.use('/api', salidaRoutes);
app.use('/api', reservaRoutes);
app.use('/api', resenaRoutes);
app.use('/api', indicadoresRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

app.use(errorHandler);

module.exports = app;

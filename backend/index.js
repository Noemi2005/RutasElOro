const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`API Rutas de El Oro escuchando en http://localhost:${PORT}`);
  console.log(`Documentación OpenAPI disponible en http://localhost:${PORT}/api-docs`);
});

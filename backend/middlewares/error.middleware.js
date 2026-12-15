class AppError extends Error {
  constructor(message, statusCode = 400, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.code ? { code: err.code } : {}),
    });
  }

  // Errores comunes de PostgreSQL
  if (err && err.code === '22P02') {
    return res.status(400).json({ error: 'Formato de identificador o dato inválido' });
  }
  if (err && err.code === '23505') {
    return res.status(409).json({ error: 'Registro duplicado en la base de datos' });
  }
  if (err && err.code === '23503') {
    return res.status(400).json({ error: 'Referencia inválida a un recurso relacionado' });
  }

  console.error('Error no controlado:', err);
  return res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = { AppError, errorHandler };

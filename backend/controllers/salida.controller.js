const salidaService = require('../services/salida.service');

async function createSalida(req, res, next) {
  try {
    const salida = await salidaService.createSalida(req.params.destinoId, req.user.id, req.body);
    return res.status(201).json({ salida });
  } catch (err) {
    return next(err);
  }
}

async function updateSalida(req, res, next) {
  try {
    const salida = await salidaService.updateSalida(req.params.id, req.user.id, req.body);
    return res.status(200).json({ salida });
  } catch (err) {
    return next(err);
  }
}

module.exports = { createSalida, updateSalida };

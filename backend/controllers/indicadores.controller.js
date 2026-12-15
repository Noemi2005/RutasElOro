const indicadoresService = require('../services/indicadores.service');

async function getIndicadores(req, res, next) {
  try {
    const data = await indicadoresService.getIndicadores({
      canton: req.query.canton,
      fechaDesde: req.query.fechaDesde,
      fechaHasta: req.query.fechaHasta,
    });
    return res.status(200).json(data);
  } catch (err) {
    return next(err);
  }
}

module.exports = { getIndicadores };

const reservaService = require('../services/reserva.service');

async function crearReserva(req, res, next) {
  try {
    const idempotencyKey =
      req.headers['idempotency-key'] || req.body.idempotencyKey || null;
    const { reserva, idempotent } = await reservaService.crearReserva({
      salidaId: req.body.salidaId,
      visitanteId: req.user.id,
      cantidadCupos: req.body.cantidadCupos,
      idempotencyKey,
    });
    return res.status(idempotent ? 200 : 201).json({ reserva, idempotent });
  } catch (err) {
    return next(err);
  }
}

async function cancelarReserva(req, res, next) {
  try {
    const { reserva, alreadyCanceled } = await reservaService.cancelarReserva({
      reservaId: req.params.id,
      visitanteId: req.user.id,
    });
    return res.status(200).json({ reserva, alreadyCanceled });
  } catch (err) {
    return next(err);
  }
}

async function marcarAsistencia(req, res, next) {
  try {
    const reserva = await reservaService.marcarAsistencia({
      reservaId: req.params.id,
      operadorId: req.user.id,
    });
    return res.status(200).json({ reserva });
  } catch (err) {
    return next(err);
  }
}

async function listMisReservas(req, res, next) {
  try {
    const reservas = await reservaService.listMisReservas(req.user.id);
    return res.status(200).json({ reservas });
  } catch (err) {
    return next(err);
  }
}

async function listReservasBySalida(req, res, next) {
  try {
    const reservas = await reservaService.listReservasBySalida(req.params.salidaId, req.user.id);
    return res.status(200).json({ reservas });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  crearReserva,
  cancelarReserva,
  marcarAsistencia,
  listMisReservas,
  listReservasBySalida,
};

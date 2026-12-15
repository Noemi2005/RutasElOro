const resenaService = require('../services/resena.service');

async function crearResena(req, res, next) {
  try {
    const idempotencyKey =
      req.headers['idempotency-key'] || req.body.idempotencyKey || null;
    const { resena, idempotent } = await resenaService.crearResena({
      reservaId: req.body.reservaId,
      visitanteId: req.user.id,
      calificacion: req.body.calificacion,
      comentario: req.body.comentario,
      idempotencyKey,
    });
    return res.status(idempotent ? 200 : 201).json({ resena, idempotent });
  } catch (err) {
    return next(err);
  }
}

async function editarResena(req, res, next) {
  try {
    const resena = await resenaService.editarResena({
      resenaId: req.params.id,
      visitanteId: req.user.id,
      calificacion: req.body.calificacion,
      comentario: req.body.comentario,
    });
    return res.status(200).json({ resena });
  } catch (err) {
    return next(err);
  }
}

async function ocultarResena(req, res, next) {
  try {
    const resena = await resenaService.ocultarResena({
      resenaId: req.params.id,
      adminId: req.user.id,
      motivo: req.body.motivo,
    });
    return res.status(200).json({ resena });
  } catch (err) {
    return next(err);
  }
}

async function listForAdmin(_req, res, next) {
  try {
    const resenas = await resenaService.listForAdmin();
    return res.status(200).json({ resenas });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  crearResena,
  editarResena,
  ocultarResena,
  listForAdmin,
};

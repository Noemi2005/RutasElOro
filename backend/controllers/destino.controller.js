const destinoService = require('../services/destino.service');
const categoriaModel = require('../models/categoria.model');

async function listCategorias(_req, res, next) {
  try {
    const categorias = await categoriaModel.findAll();
    return res.status(200).json({ categorias });
  } catch (err) {
    return next(err);
  }
}

async function listCantones(_req, res, next) {
  try {
    const cantones = await destinoService.listCantones();
    return res.status(200).json({ cantones });
  } catch (err) {
    return next(err);
  }
}

async function listCatalogo(req, res, next) {
  try {
    const data = await destinoService.listCatalogo({
      page: req.query.page,
      limit: req.query.limit,
      canton: req.query.canton,
      categoriaId: req.query.categoriaId,
      q: req.query.q,
    });
    return res.status(200).json(data);
  } catch (err) {
    return next(err);
  }
}

async function getDetalle(req, res, next) {
  try {
    const destino = await destinoService.getDetalle(req.params.id, req.user);
    return res.status(200).json({ destino });
  } catch (err) {
    return next(err);
  }
}

async function listOperadorDestinos(req, res, next) {
  try {
    const destinos = await destinoService.listByOperador(req.user.id);
    return res.status(200).json({ destinos });
  } catch (err) {
    return next(err);
  }
}

async function listAdminDestinos(req, res, next) {
  try {
    const destinos = await destinoService.listForAdmin({ estado: req.query.estado });
    return res.status(200).json({ destinos });
  } catch (err) {
    return next(err);
  }
}

async function createDestino(req, res, next) {
  try {
    const destino = await destinoService.createDestino(req.user, req.body);
    return res.status(201).json({ destino });
  } catch (err) {
    return next(err);
  }
}

async function updateDestino(req, res, next) {
  try {
    const destino = await destinoService.updateDestino(req.params.id, req.user, req.body);
    return res.status(200).json({ destino });
  } catch (err) {
    return next(err);
  }
}

async function enviarARevision(req, res, next) {
  try {
    const destino = await destinoService.enviarARevision(req.params.id, req.user.id);
    return res.status(200).json({ destino });
  } catch (err) {
    return next(err);
  }
}

async function aprobarDestino(req, res, next) {
  try {
    const destino = await destinoService.aprobarDestino(req.params.id, req.user.id);
    return res.status(200).json({ destino });
  } catch (err) {
    return next(err);
  }
}

async function devolverDestino(req, res, next) {
  try {
    const destino = await destinoService.devolverDestino(req.params.id, req.user.id, req.body.motivo);
    return res.status(200).json({ destino });
  } catch (err) {
    return next(err);
  }
}

async function archivarDestino(req, res, next) {
  try {
    const destino = await destinoService.archivarDestino(req.params.id, req.user.id, req.body.motivo);
    return res.status(200).json({ destino });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCategorias,
  listCantones,
  listCatalogo,
  getDetalle,
  listOperadorDestinos,
  listAdminDestinos,
  createDestino,
  updateDestino,
  enviarARevision,
  aprobarDestino,
  devolverDestino,
  archivarDestino,
};

const destinoModel = require('../models/destino.model');
const salidaModel = require('../models/salida.model');
const resenaModel = require('../models/resena.model');
const categoriaModel = require('../models/categoria.model');
const { AppError } = require('../middlewares/error.middleware');

function validarCoordenadas(latitud, longitud) {
  const lat = Number(latitud);
  const lng = Number(longitud);
  if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new AppError('Coordenadas inválidas: latitud debe estar entre -90 y 90 y longitud entre -180 y 180', 400);
  }
  return { lat, lng };
}

async function listCatalogo({ page = 1, limit = 10, canton, categoriaId, q }) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
  return destinoModel.findPublishedPaginated({
    page: safePage,
    limit: safeLimit,
    canton,
    categoriaId,
    q,
  });
}

async function getDetalle(destinoId, user) {
  const destino = await destinoModel.findById(destinoId);
  if (!destino) {
    throw new AppError('Destino no encontrado', 404);
  }

  // Solo destinos PUBLICADOS son visibles al público/visitantes.
  // Operador dueño y Admin pueden ver destinos en otros estados.
  if (destino.estado !== 'PUBLICADO') {
    const isAdmin = user && user.rol === 'ADMIN';
    const isOwner = user && user.rol === 'OPERADOR' && user.id === destino.operador_id;
    if (!isAdmin && !isOwner) {
      throw new AppError('Destino no disponible en el catálogo', 404);
    }
  }

  const onlyUpcoming = !user || user.rol === 'VISITANTE';
  const salidas = await salidaModel.findByDestino(destinoId, onlyUpcoming);
  const resenas = await resenaModel.findVisibleByDestino(destinoId);

  return { ...destino, salidas, resenas };
}

async function listByOperador(operadorId) {
  const destinos = await destinoModel.findByOperador(operadorId);
  const enriched = await Promise.all(
    destinos.map(async (d) => ({
      ...d,
      salidas: await salidaModel.findByDestino(d.id, false),
    }))
  );
  return enriched;
}

async function listForAdmin({ estado }) {
  return destinoModel.findForAdmin({ estado });
}

function normalizarImagenes(imagenes, imagenUrl) {
  let list = [];
  if (Array.isArray(imagenes)) {
    list = imagenes
      .map((u) => (typeof u === 'string' ? u.trim() : ''))
      .filter((u) => u.length > 0);
  }
  if (list.length === 0 && typeof imagenUrl === 'string' && imagenUrl.trim().length > 0) {
    list = [imagenUrl.trim()];
  }
  return list;
}

async function createDestino(user, payload) {
  const { categoriaId, titulo, descripcion, canton, imagenUrl, imagenes, latitud, longitud } = payload;
  const imgs = normalizarImagenes(imagenes, imagenUrl);
  if (!categoriaId || !titulo || !descripcion || !canton || imgs.length === 0) {
    throw new AppError('Todos los campos obligatorios y al menos una imagen deben completarse', 400);
  }

  const cat = await categoriaModel.findById(Number(categoriaId));
  if (!cat) {
    throw new AppError('Categoría no encontrada', 400);
  }

  const { lat, lng } = validarCoordenadas(latitud, longitud);
  const created = await destinoModel.create({
    operadorId: user.id,
    categoriaId: Number(categoriaId),
    titulo: titulo.trim(),
    descripcion: descripcion.trim(),
    canton: canton.trim(),
    imagenUrl: imgs[0],
    imagenes: imgs,
    latitud: lat,
    longitud: lng,
  });

  // Si un ADMIN solicita crearlo directamente publicado, se permite
  if (user.rol === 'ADMIN' && payload.estado === 'PUBLICADO') {
    return destinoModel.updateEstado(created.id, {
      estado: 'PUBLICADO',
      motivoRevision: null,
      revisadoPor: user.id,
    });
  }
  return created;
}

async function updateDestino(destinoId, user, payload) {
  const destino = await destinoModel.findById(destinoId);
  if (!destino) {
    throw new AppError('Destino no encontrado', 404);
  }
  if (user.rol !== 'ADMIN' && destino.operador_id !== user.id) {
    throw new AppError('No tiene permisos para editar un destino que pertenece a otro operador', 403);
  }
  if (destino.estado === 'ARCHIVADO' && user.rol !== 'ADMIN') {
    throw new AppError('No se puede editar un destino archivado', 409);
  }

  let lat = undefined;
  let lng = undefined;
  if (payload.latitud !== undefined || payload.longitud !== undefined) {
    const coords = validarCoordenadas(
      payload.latitud !== undefined ? payload.latitud : destino.latitud,
      payload.longitud !== undefined ? payload.longitud : destino.longitud
    );
    lat = coords.lat;
    lng = coords.lng;
  }

  if (payload.categoriaId !== undefined) {
    const cat = await categoriaModel.findById(Number(payload.categoriaId));
    if (!cat) {
      throw new AppError('Categoría no encontrada', 400);
    }
  }

  let nextImagenes = null;
  let nextImagenUrl = null;
  if (payload.imagenes !== undefined || payload.imagenUrl !== undefined) {
    const imgs = normalizarImagenes(payload.imagenes, payload.imagenUrl);
    if (imgs.length === 0) {
      throw new AppError('Debe registrar al menos una imagen válida', 400);
    }
    nextImagenes = imgs;
    nextImagenUrl = imgs[0];
  }

  return destinoModel.update(destinoId, {
    categoriaId: payload.categoriaId !== undefined ? Number(payload.categoriaId) : null,
    titulo: payload.titulo ? payload.titulo.trim() : null,
    descripcion: payload.descripcion ? payload.descripcion.trim() : null,
    canton: payload.canton ? payload.canton.trim() : null,
    imagenUrl: nextImagenUrl,
    imagenes: nextImagenes,
    latitud: lat !== undefined ? lat : null,
    longitud: lng !== undefined ? lng : null,
  });
}

async function enviarARevision(destinoId, operadorId) {
  const destino = await destinoModel.findById(destinoId);
  if (!destino) {
    throw new AppError('Destino no encontrado', 404);
  }
  if (destino.operador_id !== operadorId) {
    throw new AppError('No tiene permisos sobre este destino', 403);
  }
  if (destino.estado !== 'BORRADOR') {
    throw new AppError('Solo los destinos en estado BORRADOR pueden enviarse a revisión', 409);
  }

  return destinoModel.updateEstado(destinoId, {
    estado: 'EN_REVISION',
    motivoRevision: null,
    revisadoPor: null,
  });
}

async function aprobarDestino(destinoId, adminId) {
  const destino = await destinoModel.findById(destinoId);
  if (!destino) {
    throw new AppError('Destino no encontrado', 404);
  }
  if (destino.estado !== 'EN_REVISION') {
    throw new AppError('Solo los destinos en EN_REVISION pueden aprobarse', 409);
  }

  const updated = await destinoModel.updateEstado(destinoId, {
    estado: 'PUBLICADO',
    motivoRevision: null,
    revisadoPor: adminId,
  });
  await destinoModel.registrarModeracion({
    entidadId: destinoId,
    accion: 'APROBAR',
    actorId: adminId,
    motivo: 'Aprobado para publicación en catálogo',
  });
  return updated;
}

async function devolverDestino(destinoId, adminId, motivo) {
  if (!motivo || !motivo.trim()) {
    throw new AppError('Debe indicar un motivo para devolver el destino a borrador', 400);
  }
  const destino = await destinoModel.findById(destinoId);
  if (!destino) {
    throw new AppError('Destino no encontrado', 404);
  }
  if (destino.estado !== 'EN_REVISION') {
    throw new AppError('Solo los destinos en EN_REVISION pueden devolverse a borrador', 409);
  }

  const updated = await destinoModel.updateEstado(destinoId, {
    estado: 'BORRADOR',
    motivoRevision: motivo.trim(),
    revisadoPor: adminId,
  });
  await destinoModel.registrarModeracion({
    entidadId: destinoId,
    accion: 'DEVOLVER_BORRADOR',
    actorId: adminId,
    motivo: motivo.trim(),
  });
  return updated;
}

async function archivarDestino(destinoId, adminId, motivo) {
  if (!motivo || !motivo.trim()) {
    throw new AppError('Debe indicar un motivo para archivar el destino', 400);
  }
  const destino = await destinoModel.findById(destinoId);
  if (!destino) {
    throw new AppError('Destino no encontrado', 404);
  }
  if (destino.estado === 'ARCHIVADO') {
    return destino;
  }

  const updated = await destinoModel.updateEstado(destinoId, {
    estado: 'ARCHIVADO',
    motivoRevision: motivo.trim(),
    revisadoPor: adminId,
  });
  await destinoModel.registrarModeracion({
    entidadId: destinoId,
    accion: 'ARCHIVAR',
    actorId: adminId,
    motivo: motivo.trim(),
  });
  return updated;
}

async function listCantones() {
  return destinoModel.findCantones();
}

module.exports = {
  listCatalogo,
  getDetalle,
  listByOperador,
  listForAdmin,
  createDestino,
  updateDestino,
  enviarARevision,
  aprobarDestino,
  devolverDestino,
  archivarDestino,
  listCantones,
};

const destinoModel = require('../models/destino.model');
const salidaModel = require('../models/salida.model');
const { AppError } = require('../middlewares/error.middleware');

async function createSalida(destinoId, operadorId, { fechaSalida, fechaCierreReservas, capacidadTotal }) {
  const destino = await destinoModel.findById(destinoId);
  if (!destino) {
    throw new AppError('Destino no encontrado', 404);
  }
  if (destino.operador_id !== operadorId) {
    throw new AppError('No tiene permisos para programar salidas en este destino', 403);
  }
  if (destino.estado === 'ARCHIVADO') {
    throw new AppError('No se pueden programar salidas en un destino archivado', 409);
  }

  const cap = Number(capacidadTotal);
  const fSalida = new Date(fechaSalida);
  const fCierre = new Date(fechaCierreReservas);

  if (!fechaSalida || !fechaCierreReservas || Number.isNaN(fSalida.getTime()) || Number.isNaN(fCierre.getTime())) {
    throw new AppError('Fechas de salida y cierre inválidas', 400);
  }
  if (fCierre > fSalida) {
    throw new AppError('La fecha de cierre de reservas no puede ser posterior a la fecha de salida', 400);
  }
  if (!Number.isInteger(cap) || cap <= 0) {
    throw new AppError('La capacidad total debe ser un entero positivo', 400);
  }

  return salidaModel.create({
    destinoId,
    fechaSalida: fSalida.toISOString(),
    fechaCierreReservas: fCierre.toISOString(),
    capacidadTotal: cap,
  });
}

async function updateSalida(salidaId, operadorId, { fechaSalida, fechaCierreReservas, capacidadTotal }) {
  const salida = await salidaModel.findById(salidaId);
  if (!salida) {
    throw new AppError('Salida no encontrada', 404);
  }
  if (salida.operador_id !== operadorId) {
    throw new AppError('No tiene permisos para editar esta salida', 403);
  }

  const activeCount = await salidaModel.countActiveReservations(salidaId);
  const currentCap = Number(salida.capacidad_total);
  const requestedCap = capacidadTotal !== undefined ? Number(capacidadTotal) : null;

  if (activeCount > 0) {
    const fechaChanged =
      fechaSalida && new Date(fechaSalida).getTime() !== new Date(salida.fecha_salida).getTime();
    const capChanged = requestedCap !== null && requestedCap !== currentCap;

    if (fechaChanged || capChanged) {
      throw new AppError(
        'Una salida con reservas activas conserva la fecha y el aforo registrados',
        409
      );
    }
  }

  const nextFechaSalida = fechaSalida ? new Date(fechaSalida) : new Date(salida.fecha_salida);
  const nextFechaCierre = fechaCierreReservas
    ? new Date(fechaCierreReservas)
    : new Date(salida.fecha_cierre_reservas);

  if (Number.isNaN(nextFechaSalida.getTime()) || Number.isNaN(nextFechaCierre.getTime())) {
    throw new AppError('Fechas inválidas', 400);
  }
  if (nextFechaCierre > nextFechaSalida) {
    throw new AppError('La fecha de cierre no puede ser posterior a la salida', 400);
  }

  const nextCap = capacidadTotal !== undefined ? Number(capacidadTotal) : null;
  if (nextCap !== null && (!Number.isInteger(nextCap) || nextCap <= 0)) {
    throw new AppError('La capacidad debe ser un entero positivo', 400);
  }

  // Solo se toca capacidad/cupos si el aforo realmente cambia; de lo contrario
  // `cupos_disponibles` se conserva (evita reiniciarlo al editar solo fechas).
  const capacityChanged = nextCap !== null && nextCap !== currentCap;

  return salidaModel.update(salidaId, {
    fechaSalida: fechaSalida ? nextFechaSalida.toISOString() : null,
    fechaCierreReservas: fechaCierreReservas ? nextFechaCierre.toISOString() : null,
    capacidadTotal: capacityChanged ? nextCap : null,
  });
}

module.exports = { createSalida, updateSalida };

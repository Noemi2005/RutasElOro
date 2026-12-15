const indicadoresModel = require('../models/indicadores.model');

async function getIndicadores({ canton, fechaDesde, fechaHasta }) {
  const raw = await indicadoresModel.getIndicadores({ canton, fechaDesde, fechaHasta });

  const reservasPorEstado = {
    CONFIRMADA: 0,
    ASISTIDA: 0,
    CANCELADA: 0,
  };
  const cuposPorEstado = {
    CONFIRMADA: 0,
    ASISTIDA: 0,
    CANCELADA: 0,
  };

  for (const row of raw.reservasPorEstadoRows) {
    reservasPorEstado[row.estado] = row.total_reservas;
    cuposPorEstado[row.estado] = row.total_cupos;
  }

  const capacidadTotal = raw.salidas.capacidad_total;
  const cuposOcupados = cuposPorEstado.CONFIRMADA + cuposPorEstado.ASISTIDA;

  const porcentajeOcupacion =
    capacidadTotal > 0 ? Number(((cuposOcupados / capacidadTotal) * 100).toFixed(2)) : null;

  const calificacionPromedio =
    raw.resenas.total_resenas_visibles > 0
      ? Number(Number(raw.resenas.promedio_calificacion).toFixed(2))
      : null;

  const ocupacionPorCanton = raw.porCanton.map((c) => ({
    canton: c.canton,
    capacidadTotal: c.capacidad_total,
    cuposOcupados: c.cupos_ocupados,
    porcentajeOcupacion:
      c.capacidad_total > 0
        ? Number(((c.cupos_ocupados / c.capacidad_total) * 100).toFixed(2))
        : null,
  }));

  return {
    filtros: {
      canton: canton || null,
      fechaDesde: fechaDesde || null,
      fechaHasta: fechaHasta || null,
    },
    totalSalidas: raw.salidas.total_salidas,
    capacidadTotal,
    cuposOcupados,
    reservasPorEstado,
    cuposPorEstado,
    porcentajeOcupacion,
    porcentajeOcupacionTexto: porcentajeOcupacion === null ? 'Sin datos' : `${porcentajeOcupacion}%`,
    totalResenasVisibles: raw.resenas.total_resenas_visibles,
    calificacionPromedio,
    calificacionPromedioTexto: calificacionPromedio === null ? 'Sin datos' : `${calificacionPromedio}`,
    ocupacionPorCanton,
  };
}

module.exports = { getIndicadores };

export interface OcupacionCanton {
  canton: string;
  capacidadTotal: number;
  cuposOcupados: number;
  porcentajeOcupacion: number | null;
}

export interface IndicadoresResponse {
  filtros: {
    canton: string | null;
    fechaDesde: string | null;
    fechaHasta: string | null;
  };
  totalSalidas: number;
  capacidadTotal: number;
  cuposOcupados: number;
  reservasPorEstado: {
    CONFIRMADA: number;
    ASISTIDA: number;
    CANCELADA: number;
  };
  cuposPorEstado: {
    CONFIRMADA: number;
    ASISTIDA: number;
    CANCELADA: number;
  };
  porcentajeOcupacion: number | null;
  porcentajeOcupacionTexto: string;
  totalResenasVisibles: number;
  calificacionPromedio: number | null;
  calificacionPromedioTexto: string;
  ocupacionPorCanton: OcupacionCanton[];
}

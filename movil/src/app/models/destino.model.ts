export type EstadoDestino = 'BORRADOR' | 'EN_REVISION' | 'PUBLICADO' | 'ARCHIVADO';

export interface Categoria {
  id: number;
  nombre: string;
  icono: string;
}

export interface Salida {
  id: string;
  destino_id: string;
  fecha_salida: string;
  fecha_cierre_reservas: string;
  capacidad_total: number;
  cupos_disponibles: number;
  reservas_activas?: number;
  created_at?: string;
}

export interface ResenaPublica {
  id: string;
  reserva_id: string;
  destino_id: string;
  visitante_id: string;
  visitante_nombre: string;
  calificacion: number;
  comentario: string;
  visible: boolean;
  created_at: string;
  updated_at?: string;
}

export interface Destino {
  id: string;
  operador_id: string;
  categoria_id: number;
  titulo: string;
  descripcion: string;
  canton: string;
  imagen_url: string;
  imagenes?: string[];
  latitud: number;
  longitud: number;
  estado: EstadoDestino;
  motivo_revision?: string | null;
  revisado_por?: string | null;
  revisado_en?: string | null;
  categoria_nombre?: string;
  categoria_icono?: string;
  operador_nombre?: string;
  operador_email?: string;
  proximas_salidas?: number;
  calificacion_promedio?: number | null;
  salidas?: Salida[];
  resenas?: ResenaPublica[];
  created_at?: string;
  updated_at?: string;
}

export interface PaginatedDestinos {
  items: Destino[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

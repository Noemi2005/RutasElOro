export type EstadoReserva = 'CONFIRMADA' | 'CANCELADA' | 'ASISTIDA';

export interface Reserva {
  id: string;
  salida_id: string;
  visitante_id: string;
  cantidad_cupos: number;
  estado: EstadoReserva;
  idempotency_key?: string | null;
  cancelada_en?: string | null;
  asistida_en?: string | null;
  created_at: string;
  fecha_salida?: string;
  fecha_cierre_reservas?: string;
  capacidad_total?: number;
  cupos_disponibles?: number;
  destino_id?: string;
  destino_titulo?: string;
  destino_canton?: string;
  destino_imagen_url?: string;
  resena_id?: string | null;
  resena_calificacion?: number | null;
  resena_comentario?: string | null;
  resena_visible?: boolean | null;
  visitante_nombre?: string;
  visitante_email?: string;
}

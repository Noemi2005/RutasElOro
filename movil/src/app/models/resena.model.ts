export type EstadoColaResena = 'PENDIENTE' | 'SINCRONIZADA' | 'REQUIERE_CORRECCION';

export interface ResenaPendiente {
  idempotencyKey: string;
  reservaId: string;
  destinoTitulo: string;
  calificacion: number;
  comentario: string;
  estado: EstadoColaResena;
  motivoError?: string | null;
  updatedAt: string;
}

export interface ResenaAdmin {
  id: string;
  reserva_id: string;
  destino_id: string;
  visitante_id: string;
  calificacion: number;
  comentario: string;
  visible: boolean;
  motivo_ocultamiento?: string | null;
  ocultada_por?: string | null;
  ocultada_en?: string | null;
  visitante_nombre: string;
  visitante_email: string;
  destino_titulo: string;
  destino_canton: string;
  created_at: string;
}

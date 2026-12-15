import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import type { Reserva } from '../models/reserva.model';

import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class ReservaService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiUrl = environment.apiUrl;

  generateIdempotencyKey(prefix = 'res'): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  async crearReserva(
    salidaId: string,
    cantidadCupos: number,
    idempotencyKey?: string,
  ): Promise<{ reserva: Reserva; idempotent: boolean }> {
    const key = idempotencyKey || this.generateIdempotencyKey('reserva');
    return firstValueFrom(
      this.http.post<{ reserva: Reserva; idempotent: boolean }>(
        `${this.apiUrl}/reservas`,
        { salidaId, cantidadCupos },
        { headers: this.auth.getAuthHeaders({ 'Idempotency-Key': key }) },
      ),
    );
  }

  async getMisReservas(): Promise<Reserva[]> {
    const res = await firstValueFrom(
      this.http.get<{ reservas: Reserva[] }>(`${this.apiUrl}/reservas/mias`, {
        headers: this.auth.getAuthHeaders(),
      }),
    );
    return res.reservas;
  }

  async cancelarReserva(reservaId: string): Promise<{ reserva: Reserva; alreadyCanceled: boolean }> {
    return firstValueFrom(
      this.http.post<{ reserva: Reserva; alreadyCanceled: boolean }>(
        `${this.apiUrl}/reservas/${reservaId}/cancelar`,
        {},
        { headers: this.auth.getAuthHeaders() },
      ),
    );
  }

  async getReservasBySalida(salidaId: string): Promise<Reserva[]> {
    const res = await firstValueFrom(
      this.http.get<{ reservas: Reserva[] }>(`${this.apiUrl}/operador/salidas/${salidaId}/reservas`, {
        headers: this.auth.getAuthHeaders(),
      }),
    );
    return res.reservas;
  }

  async marcarAsistencia(reservaId: string): Promise<Reserva> {
    const res = await firstValueFrom(
      this.http.post<{ reserva: Reserva }>(
        `${this.apiUrl}/reservas/${reservaId}/asistencia`,
        {},
        { headers: this.auth.getAuthHeaders() },
      ),
    );
    return res.reserva;
  }
}

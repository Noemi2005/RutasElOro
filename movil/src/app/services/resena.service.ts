import type { HttpErrorResponse } from '@angular/common/http';
import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import type { ResenaAdmin, ResenaPendiente } from '../models/resena.model';

import { AuthService } from './auth.service';
import { NetworkService } from './network.service';

@Injectable({ providedIn: 'root' })
export class ResenaService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly network = inject(NetworkService);
  private readonly apiUrl = environment.apiUrl;

  readonly cola = signal<ResenaPendiente[]>([]);

  constructor() {
    // Cargar cola aislada por cuenta cuando cambie el usuario autenticado
    effect(() => {
      const user = this.auth.usuario();
      if (user) {
        this.loadQueue(user.id);
      } else {
        this.cola.set([]);
      }
    });

    // Reintento automático cuando vuelve la conexión
    effect(() => {
      const online = this.network.isOnline();
      const user = this.auth.usuario();
      if (online && user && this.cola().some((item) => item.estado === 'PENDIENTE')) {
        this.sincronizarCola();
      }
    });
  }

  private storageKey(userId: string): string {
    return `rutas_el_oro:${userId}:cola_resenas`;
  }

  async loadQueue(userId?: string): Promise<ResenaPendiente[]> {
    const uid = userId || this.auth.usuario()?.id;
    if (!uid) {
      this.cola.set([]);
      return [];
    }
    const { value } = await Preferences.get({ key: this.storageKey(uid) });
    if (!value) {
      this.cola.set([]);
      return [];
    }
    try {
      const parsed = JSON.parse(value) as ResenaPendiente[];
      this.cola.set(parsed);
      return parsed;
    } catch {
      this.cola.set([]);
      return [];
    }
  }

  private async persistQueue(items: ResenaPendiente[]): Promise<void> {
    const uid = this.auth.usuario()?.id;
    this.cola.set(items);
    if (!uid) return;
    await Preferences.set({ key: this.storageKey(uid), value: JSON.stringify(items) });
  }

  async enviarOEncolarResena(payload: {
    reservaId: string;
    destinoTitulo: string;
    calificacion: number;
    comentario: string;
    existingKey?: string;
  }): Promise<{ status: 'SINCRONIZADA' | 'PENDIENTE' | 'REQUIERE_CORRECCION'; message: string }> {
    const idempotencyKey =
      payload.existingKey ||
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `resena-${crypto.randomUUID()}`
        : `resena-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

    const draft: ResenaPendiente = {
      idempotencyKey,
      reservaId: payload.reservaId,
      destinoTitulo: payload.destinoTitulo,
      calificacion: payload.calificacion,
      comentario: payload.comentario,
      estado: 'PENDIENTE',
      motivoError: null,
      updatedAt: new Date().toISOString(),
    };

    const current = this.cola().filter((i) => i.idempotencyKey !== idempotencyKey);
    await this.persistQueue([draft, ...current]);

    if (!this.network.isOnline()) {
      return {
        status: 'PENDIENTE',
        message: 'Sin conexión: tu reseña se guardó localmente y se enviará al reconectar.',
      };
    }

    return this.intentarEnvio(draft);
  }

  async intentarEnvio(
    item: ResenaPendiente,
  ): Promise<{ status: 'SINCRONIZADA' | 'PENDIENTE' | 'REQUIERE_CORRECCION'; message: string }> {
    try {
      await firstValueFrom(
        this.http.post(
          `${this.apiUrl}/resenas`,
          {
            reservaId: item.reservaId,
            calificacion: item.calificacion,
            comentario: item.comentario,
          },
          { headers: this.auth.getAuthHeaders({ 'Idempotency-Key': item.idempotencyKey }) },
        ),
      );

      const updated = this.cola().map((q) =>
        q.idempotencyKey === item.idempotencyKey
          ? { ...q, estado: 'SINCRONIZADA' as const, motivoError: null, updatedAt: new Date().toISOString() }
          : q,
      );
      await this.persistQueue(updated);
      return { status: 'SINCRONIZADA', message: 'Reseña sincronizada correctamente con el servidor.' };
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      // Fallo de red (status 0) -> conservar pendiente
      if (!httpErr.status || httpErr.status === 0) {
        const updated = this.cola().map((q) =>
          q.idempotencyKey === item.idempotencyKey
            ? {
                ...q,
                estado: 'PENDIENTE' as const,
                motivoError: 'Sin conexión con el servidor. Queda pendiente de reintento.',
                updatedAt: new Date().toISOString(),
              }
            : q,
        );
        await this.persistQueue(updated);
        return {
          status: 'PENDIENTE',
          message: 'Fallo temporal de red: la reseña permanece pendiente para reintento.',
        };
      }

      // Error de validación/elegibilidad del servidor -> conservar texto y marcar REQUIERE_CORRECCION
      const serverMsg =
        (httpErr.error && typeof httpErr.error.error === 'string' && httpErr.error.error) ||
        'El servidor rechazó la reseña.';
      const updated = this.cola().map((q) =>
        q.idempotencyKey === item.idempotencyKey
          ? {
              ...q,
              estado: 'REQUIERE_CORRECCION' as const,
              motivoError: serverMsg,
              updatedAt: new Date().toISOString(),
            }
          : q,
      );
      await this.persistQueue(updated);
      return { status: 'REQUIERE_CORRECCION', message: serverMsg };
    }
  }

  async sincronizarCola(): Promise<void> {
    const pendientes = this.cola().filter((i) => i.estado === 'PENDIENTE');
    for (const item of pendientes) {
      await this.intentarEnvio(item);
    }
  }

  async limpiarSincronizadas(): Promise<void> {
    const remaining = this.cola().filter((i) => i.estado !== 'SINCRONIZADA');
    await this.persistQueue(remaining);
  }

  async editarResenaOnline(resenaId: string, calificacion: number, comentario: string): Promise<void> {
    await firstValueFrom(
      this.http.put(
        `${this.apiUrl}/resenas/${resenaId}`,
        { calificacion, comentario },
        { headers: this.auth.getAuthHeaders() },
      ),
    );
  }

  async getAdminResenas(): Promise<ResenaAdmin[]> {
    const res = await firstValueFrom(
      this.http.get<{ resenas: ResenaAdmin[] }>(`${this.apiUrl}/admin/resenas`, {
        headers: this.auth.getAuthHeaders(),
      }),
    );
    return res.resenas;
  }

  async ocultarResena(resenaId: string, motivo: string): Promise<void> {
    await firstValueFrom(
      this.http.post(
        `${this.apiUrl}/admin/resenas/${resenaId}/ocultar`,
        { motivo },
        { headers: this.auth.getAuthHeaders() },
      ),
    );
  }
}

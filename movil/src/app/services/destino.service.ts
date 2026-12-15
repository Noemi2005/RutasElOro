import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import type { Categoria, Destino, PaginatedDestinos, Salida } from '../models/destino.model';

import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class DestinoService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiUrl = environment.apiUrl;

  async getCategorias(): Promise<Categoria[]> {
    const res = await firstValueFrom(this.http.get<{ categorias: Categoria[] }>(`${this.apiUrl}/categorias`));
    return res.categorias;
  }

  async getCantones(): Promise<string[]> {
    const res = await firstValueFrom(this.http.get<{ cantones: string[] }>(`${this.apiUrl}/cantones`));
    return res.cantones;
  }

  async getCatalogo(filters: {
    page?: number;
    limit?: number;
    canton?: string;
    categoriaId?: number | null;
    q?: string;
  }): Promise<PaginatedDestinos> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', String(filters.page));
    if (filters.limit) params = params.set('limit', String(filters.limit));
    if (filters.canton) params = params.set('canton', filters.canton);
    if (filters.categoriaId) params = params.set('categoriaId', String(filters.categoriaId));
    if (filters.q) params = params.set('q', filters.q);

    return firstValueFrom(
      this.http.get<PaginatedDestinos>(`${this.apiUrl}/destinos`, {
        params,
        headers: this.auth.getAuthHeaders(),
      }),
    );
  }

  async getDetalle(id: string): Promise<Destino> {
    const res = await firstValueFrom(
      this.http.get<{ destino: Destino }>(`${this.apiUrl}/destinos/${id}`, {
        headers: this.auth.getAuthHeaders(),
      }),
    );
    return res.destino;
  }

  async getMisDestinos(): Promise<Destino[]> {
    const res = await firstValueFrom(
      this.http.get<{ destinos: Destino[] }>(`${this.apiUrl}/operador/destinos`, {
        headers: this.auth.getAuthHeaders(),
      }),
    );
    return res.destinos;
  }

  async createDestino(payload: {
    categoriaId: number;
    titulo: string;
    descripcion: string;
    canton: string;
    imagenUrl: string;
    imagenes?: string[];
    latitud: number;
    longitud: number;
    estado?: 'BORRADOR' | 'PUBLICADO';
  }): Promise<Destino> {
    const res = await firstValueFrom(
      this.http.post<{ destino: Destino }>(`${this.apiUrl}/destinos`, payload, {
        headers: this.auth.getAuthHeaders(),
      }),
    );
    return res.destino;
  }

  async updateDestino(
    id: string,
    payload: Partial<{
      categoriaId: number;
      titulo: string;
      descripcion: string;
      canton: string;
      imagenUrl: string;
      imagenes: string[];
      latitud: number;
      longitud: number;
    }>,
  ): Promise<Destino> {
    const res = await firstValueFrom(
      this.http.put<{ destino: Destino }>(`${this.apiUrl}/destinos/${id}`, payload, {
        headers: this.auth.getAuthHeaders(),
      }),
    );
    return res.destino;
  }

  async enviarARevision(id: string): Promise<Destino> {
    const res = await firstValueFrom(
      this.http.post<{ destino: Destino }>(
        `${this.apiUrl}/destinos/${id}/enviar-revision`,
        {},
        { headers: this.auth.getAuthHeaders() },
      ),
    );
    return res.destino;
  }

  async createSalida(
    destinoId: string,
    payload: { fechaSalida: string; fechaCierreReservas: string; capacidadTotal: number },
  ): Promise<Salida> {
    const res = await firstValueFrom(
      this.http.post<{ salida: Salida }>(`${this.apiUrl}/destinos/${destinoId}/salidas`, payload, {
        headers: this.auth.getAuthHeaders(),
      }),
    );
    return res.salida;
  }

  async getAdminDestinos(estado?: string): Promise<Destino[]> {
    let params = new HttpParams();
    if (estado) params = params.set('estado', estado);
    const res = await firstValueFrom(
      this.http.get<{ destinos: Destino[] }>(`${this.apiUrl}/admin/destinos`, {
        params,
        headers: this.auth.getAuthHeaders(),
      }),
    );
    return res.destinos;
  }

  async aprobarDestino(id: string): Promise<Destino> {
    const res = await firstValueFrom(
      this.http.post<{ destino: Destino }>(
        `${this.apiUrl}/admin/destinos/${id}/aprobar`,
        {},
        { headers: this.auth.getAuthHeaders() },
      ),
    );
    return res.destino;
  }

  async devolverDestino(id: string, motivo: string): Promise<Destino> {
    const res = await firstValueFrom(
      this.http.post<{ destino: Destino }>(
        `${this.apiUrl}/admin/destinos/${id}/devolver`,
        { motivo },
        { headers: this.auth.getAuthHeaders() },
      ),
    );
    return res.destino;
  }

  async archivarDestino(id: string, motivo: string): Promise<Destino> {
    const res = await firstValueFrom(
      this.http.post<{ destino: Destino }>(
        `${this.apiUrl}/admin/destinos/${id}/archivar`,
        { motivo },
        { headers: this.auth.getAuthHeaders() },
      ),
    );
    return res.destino;
  }
}

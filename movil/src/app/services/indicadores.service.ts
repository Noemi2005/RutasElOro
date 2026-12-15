import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import type { IndicadoresResponse } from '../models/indicadores.model';

import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class IndicadoresService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiUrl = environment.apiUrl;

  async getIndicadores(filters: {
    canton?: string;
    fechaDesde?: string;
    fechaHasta?: string;
  }): Promise<IndicadoresResponse> {
    let params = new HttpParams();
    if (filters.canton) params = params.set('canton', filters.canton);
    if (filters.fechaDesde) params = params.set('fechaDesde', filters.fechaDesde);
    if (filters.fechaHasta) params = params.set('fechaHasta', filters.fechaHasta);

    return firstValueFrom(
      this.http.get<IndicadoresResponse>(`${this.apiUrl}/admin/indicadores`, {
        params,
        headers: this.auth.getAuthHeaders(),
      }),
    );
  }
}

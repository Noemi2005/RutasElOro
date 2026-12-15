import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import type { AuthResponse, LoginRequest, RegisterRequest, Rol, Usuario } from '../models/auth.model';

const TOKEN_KEY = 'rutas_el_oro_token';
const USER_KEY = 'rutas_el_oro_usuario';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  private readonly _token = signal<string | null>(null);
  private readonly _usuario = signal<Usuario | null>(null);
  private readonly _loaded = signal<boolean>(false);

  readonly token = this._token.asReadonly();
  readonly usuario = this._usuario.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._token() && this._usuario()));
  readonly rol = computed<Rol | null>(() => this._usuario()?.rol ?? null);
  readonly isVisitante = computed(() => this._usuario()?.rol === 'VISITANTE');
  readonly isOperador = computed(() => this._usuario()?.rol === 'OPERADOR');
  readonly isAdmin = computed(() => this._usuario()?.rol === 'ADMIN');

  async ensureLoaded(): Promise<void> {
    if (this._loaded()) return;
    const [tokenRes, userRes] = await Promise.all([
      Preferences.get({ key: TOKEN_KEY }),
      Preferences.get({ key: USER_KEY }),
    ]);

    if (tokenRes.value && userRes.value) {
      try {
        this._token.set(tokenRes.value);
        this._usuario.set(JSON.parse(userRes.value) as Usuario);
      } catch {
        await this.clearSession();
      }
    }
    this._loaded.set(true);
  }

  getAuthHeaders(extra?: Record<string, string>): HttpHeaders {
    let headers = new HttpHeaders(extra || {});
    const t = this._token();
    if (t) {
      headers = headers.set('Authorization', `Bearer ${t}`);
    }
    return headers;
  }

  esPropietario(ownerId?: string | null): boolean {
    const user = this._usuario();
    return Boolean(user && ownerId && user.id === ownerId);
  }

  async login(payload: LoginRequest): Promise<AuthResponse> {
    const res = await firstValueFrom(this.http.post<AuthResponse>(`${this.apiUrl}/auth/login`, payload));
    await this.saveSession(res);
    return res;
  }

  async register(payload: RegisterRequest): Promise<AuthResponse> {
    const res = await firstValueFrom(this.http.post<AuthResponse>(`${this.apiUrl}/auth/register`, payload));
    await this.saveSession(res);
    return res;
  }

  async logout(): Promise<void> {
    await this.clearSession();
  }

  private async saveSession(res: AuthResponse): Promise<void> {
    this._token.set(res.token);
    this._usuario.set(res.usuario);
    this._loaded.set(true);
    await Promise.all([
      Preferences.set({ key: TOKEN_KEY, value: res.token }),
      Preferences.set({ key: USER_KEY, value: JSON.stringify(res.usuario) }),
    ]);
  }

  private async clearSession(): Promise<void> {
    this._token.set(null);
    this._usuario.set(null);
    await Promise.all([Preferences.remove({ key: TOKEN_KEY }), Preferences.remove({ key: USER_KEY })]);
  }
}

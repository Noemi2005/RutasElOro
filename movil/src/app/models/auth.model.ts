export type Rol = 'VISITANTE' | 'OPERADOR' | 'ADMIN';

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  created_at?: string;
}

export interface AuthResponse {
  token: string;
  usuario: Usuario;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  nombre: string;
  email: string;
  password: string;
}

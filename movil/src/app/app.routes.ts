import type { Routes } from '@angular/router';

import { authGuard, roleGuard } from './services/auth.guard';

export const routes: Routes = [
  {
    path: 'portada',
    loadComponent: () => import('./pages/portada/portada.page').then((m) => m.PortadaPage),
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    loadComponent: () => import('./pages/register/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'destino/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/destino-detalle/destino-detalle.page').then((m) => m.DestinoDetallePage),
  },
  {
    path: 'destino-form',
    canActivate: [roleGuard('OPERADOR', 'ADMIN')],
    loadComponent: () => import('./pages/destino-form/destino-form.page').then((m) => m.DestinoFormPage),
  },
  {
    path: 'destino-form/:id',
    canActivate: [roleGuard('OPERADOR', 'ADMIN')],
    loadComponent: () => import('./pages/destino-form/destino-form.page').then((m) => m.DestinoFormPage),
  },
  {
    path: 'tabs',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/tabs/tabs.page').then((m) => m.TabsPage),
    children: [
      {
        path: 'catalogo',
        loadComponent: () => import('./pages/catalogo/catalogo.page').then((m) => m.CatalogoPage),
      },
      {
        path: 'itinerario',
        canActivate: [roleGuard('VISITANTE')],
        loadComponent: () => import('./pages/itinerario/itinerario.page').then((m) => m.ItinerarioPage),
      },
      {
        path: 'reservas',
        canActivate: [roleGuard('VISITANTE')],
        loadComponent: () => import('./pages/mis-reservas/mis-reservas.page').then((m) => m.MisReservasPage),
      },
      {
        path: 'operador',
        canActivate: [roleGuard('OPERADOR')],
        loadComponent: () =>
          import('./pages/operador-destinos/operador-destinos.page').then((m) => m.OperadorDestinosPage),
      },
      {
        path: 'admin-revision',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/admin-revision/admin-revision.page').then((m) => m.AdminRevisionPage),
      },
      {
        path: 'dashboard',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/admin-dashboard/admin-dashboard.page').then((m) => m.AdminDashboardPage),
      },
      {
        path: '',
        redirectTo: 'catalogo',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];

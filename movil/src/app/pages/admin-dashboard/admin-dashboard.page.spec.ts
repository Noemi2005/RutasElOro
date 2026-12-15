import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { IndicadoresService } from '../../services/indicadores.service';
import { NetworkService } from '../../services/network.service';

import { AdminDashboardPage } from './admin-dashboard.page';

describe('AdminDashboardPage', () => {
  it('renderiza indicadores con Chart.js 2D y manejo de Sin datos', async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboardPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { usuario: () => ({ nombre: 'Admin', rol: 'ADMIN' }) } },
        { provide: NetworkService, useValue: { isOnline: () => true } },
        { provide: DestinoService, useValue: { getCantones: async () => [] } },
        {
          provide: IndicadoresService,
          useValue: {
            getIndicadores: async () => ({
              totalSalidas: 0,
              capacidadTotal: 0,
              cuposOcupados: 0,
              porcentajeOcupacion: null,
              porcentajeOcupacionTexto: 'Sin datos',
              totalResenasVisibles: 0,
              calificacionPromedio: null,
              calificacionPromedioTexto: 'Sin datos',
              reservasPorEstado: { CONFIRMADA: 0, ASISTIDA: 0, CANCELADA: 0 },
              ocupacionPorCanton: [],
            }),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminDashboardPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Panel de Indicadores');
    expect(text).toContain('Sin datos');
  });
});

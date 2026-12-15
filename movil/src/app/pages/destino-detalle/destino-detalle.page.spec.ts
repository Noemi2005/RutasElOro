import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { ItinerarioService } from '../../services/itinerario.service';
import { NetworkService } from '../../services/network.service';
import { ReservaService } from '../../services/reserva.service';

import { DestinoDetallePage } from './destino-detalle.page';

describe('DestinoDetallePage', () => {
  it('renderiza el detalle con OnPush y servicios inyectados', async () => {
    await TestBed.configureTestingModule({
      imports: [DestinoDetallePage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
        { provide: AuthService, useValue: { isVisitante: () => true } },
        { provide: NetworkService, useValue: { isOnline: () => true } },
        { provide: DestinoService, useValue: { getDetalle: async () => null } },
        { provide: ItinerarioService, useValue: {} },
        { provide: ReservaService, useValue: {} },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(DestinoDetallePage);
    expect(fixture.componentInstance).toBeTruthy();
  });
});

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { NetworkService } from '../../services/network.service';
import { ResenaService } from '../../services/resena.service';
import { ReservaService } from '../../services/reserva.service';

import { MisReservasPage } from './mis-reservas.page';

describe('MisReservasPage', () => {
  it('renderiza la cola y estado vacío de reservas', async () => {
    await TestBed.configureTestingModule({
      imports: [MisReservasPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: {} },
        { provide: NetworkService, useValue: { isOnline: () => true } },
        { provide: ResenaService, useValue: { loadQueue: async () => undefined, cola: () => [] } },
        { provide: ReservaService, useValue: { getMisReservas: async () => [] } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(MisReservasPage);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Aún no tienes reservas');
  });
});

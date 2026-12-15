import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { NetworkService } from '../../services/network.service';
import { ReservaService } from '../../services/reserva.service';

import { OperadorDestinosPage } from './operador-destinos.page';

describe('OperadorDestinosPage', () => {
  it('renderiza la gestión de operador con OnPush', async () => {
    await TestBed.configureTestingModule({
      imports: [OperadorDestinosPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { usuario: () => ({ nombre: 'Operador', rol: 'OPERADOR' }) } },
        { provide: NetworkService, useValue: { isOnline: () => true } },
        { provide: DestinoService, useValue: { getMisDestinos: async () => [], getCategorias: async () => [] } },
        { provide: ReservaService, useValue: {} },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(OperadorDestinosPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Mis Destinos');
  });
});

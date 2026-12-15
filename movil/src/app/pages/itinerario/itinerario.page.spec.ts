import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { ItinerarioService } from '../../services/itinerario.service';
import { NetworkService } from '../../services/network.service';

import { ItinerarioPage } from './itinerario.page';

describe('ItinerarioPage', () => {
  it('muestra estado vacío cuando no hay destinos guardados', async () => {
    await TestBed.configureTestingModule({
      imports: [ItinerarioPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: {} },
        { provide: NetworkService, useValue: { isOnline: () => false } },
        {
          provide: ItinerarioService,
          useValue: {
            load: async () => undefined,
            items: () => [],
            lastUpdated: () => null,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ItinerarioPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Tu itinerario está vacío');
  });
});

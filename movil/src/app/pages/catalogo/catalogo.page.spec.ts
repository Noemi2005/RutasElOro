import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { NetworkService } from '../../services/network.service';

import { CatalogoPage } from './catalogo.page';

describe('CatalogoPage', () => {
  it('renderiza el catálogo con controles accesibles y estado de red', async () => {
    await TestBed.configureTestingModule({
      imports: [CatalogoPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { usuario: () => ({ nombre: 'Visitante', rol: 'VISITANTE' }) } },
        { provide: NetworkService, useValue: { isOnline: () => true } },
        {
          provide: DestinoService,
          useValue: {
            getCategorias: async () => [],
            getCantones: async () => [],
            getCatalogo: async () => ({ items: [], pagination: { page: 1, limit: 6, total: 0, totalPages: 1 } }),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(CatalogoPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Catálogo de Rutas');
    expect(text).toContain('En línea');
  });
});

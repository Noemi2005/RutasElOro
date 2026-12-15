import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { BarraNavegacionComponent } from './barra-navegacion.component';

describe('BarraNavegacionComponent', () => {
  it('muestra estado de red con texto e icono cuando está autenticado', async () => {
    await TestBed.configureTestingModule({
      imports: [BarraNavegacionComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(BarraNavegacionComponent);
    fixture.componentRef.setInput('autenticado', true);
    fixture.componentRef.setInput('enLinea', false);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Sin conexión');
    expect(el.querySelector('img[alt="Rutas de El Oro"]')).not.toBeNull();
  });
});

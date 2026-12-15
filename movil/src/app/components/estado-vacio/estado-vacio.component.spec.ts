import { TestBed } from '@angular/core/testing';

import { EstadoVacioComponent } from './estado-vacio.component';

describe('EstadoVacioComponent', () => {
  it('muestra título, mensaje y forma decorativa de viaje', async () => {
    await TestBed.configureTestingModule({
      imports: [EstadoVacioComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(EstadoVacioComponent);
    fixture.componentRef.setInput('titulo', 'Sin rutas guardadas');
    fixture.componentRef.setInput('mensaje', 'Explora los cantones de El Oro para armar tu recorrido.');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Sin rutas guardadas');
    expect(el.querySelector('app-forma-decorativa')).not.toBeNull();
  });
});

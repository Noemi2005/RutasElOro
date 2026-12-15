import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PortadaPage } from './portada.page';

describe('PortadaPage', () => {
  it('renderiza los textos públicos de Rutas de El Oro desde contenido-publico', async () => {
    await TestBed.configureTestingModule({
      imports: [PortadaPage],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(PortadaPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Descubre El Oro');
    expect(text).toContain('Zaruma y Piñas');
  });
});

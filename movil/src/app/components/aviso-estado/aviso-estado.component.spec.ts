import { TestBed } from '@angular/core/testing';

import { AvisoEstadoComponent } from './aviso-estado.component';

describe('AvisoEstadoComponent', () => {
  it('renderiza icono y texto en el aviso', async () => {
    await TestBed.configureTestingModule({
      imports: [AvisoEstadoComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(AvisoEstadoComponent);
    fixture.componentRef.setInput('tipo', 'exito');
    fixture.componentRef.setInput('mensaje', 'Itinerario guardado sin conexión.');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Itinerario guardado sin conexión.');
    expect(el.querySelector('ion-icon')).not.toBeNull();
    expect(el.querySelector('.aviso__mensaje--exito')).not.toBeNull();
  });
});

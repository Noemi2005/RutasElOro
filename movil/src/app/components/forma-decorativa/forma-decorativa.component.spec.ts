import { TestBed } from '@angular/core/testing';

import { FormaDecorativaComponent } from './forma-decorativa.component';

describe('FormaDecorativaComponent', () => {
  it('renderiza la forma de viaje con aria-hidden y color por token', async () => {
    await TestBed.configureTestingModule({
      imports: [FormaDecorativaComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(FormaDecorativaComponent);
    fixture.componentRef.setInput('tipo', 'ruta');
    fixture.componentRef.setInput('color', 'coral');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(host.style.getPropertyValue('--forma-color')).toBe('var(--color-coral)');
    expect(host.querySelector('svg')).not.toBeNull();
  });
});

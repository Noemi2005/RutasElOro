import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';

import { RegisterPage } from './register.page';

describe('RegisterPage', () => {
  it('renderiza el formulario de registro en español', async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [provideRouter([]), { provide: AuthService, useValue: { register: async () => ({}) } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(RegisterPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Crear Cuenta');
    expect(el.querySelector('input[formcontrolname="nombre"]')).not.toBeNull();
  });
});

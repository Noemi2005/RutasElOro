import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { NetworkService } from '../../services/network.service';

import { DestinoFormPage } from './destino-form.page';

describe('DestinoFormPage', () => {
  it('renderiza el formulario de destino con OnPush', async () => {
    await TestBed.configureTestingModule({
      imports: [DestinoFormPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
        { provide: AuthService, useValue: { isAdmin: () => false } },
        { provide: NetworkService, useValue: { isOnline: () => true } },
        { provide: DestinoService, useValue: { getCategorias: async () => [] } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(DestinoFormPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Registrar nuevo destino turístico');
  });
});

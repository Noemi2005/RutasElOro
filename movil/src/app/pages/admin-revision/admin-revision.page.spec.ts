import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { NetworkService } from '../../services/network.service';
import { ResenaService } from '../../services/resena.service';

import { AdminRevisionPage } from './admin-revision.page';

describe('AdminRevisionPage', () => {
  it('renderiza pestañas de revisión con OnPush', async () => {
    await TestBed.configureTestingModule({
      imports: [AdminRevisionPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { usuario: () => ({ nombre: 'Admin', rol: 'ADMIN' }) } },
        { provide: NetworkService, useValue: { isOnline: () => true } },
        { provide: DestinoService, useValue: { getAdminDestinos: async () => [] } },
        { provide: ResenaService, useValue: { getAdminResenas: async () => [] } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminRevisionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Revisión y Moderación');
  });
});

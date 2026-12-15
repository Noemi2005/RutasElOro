import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';

import { TabsPage } from './tabs.page';

describe('TabsPage', () => {
  it('crea la barra de pestañas con OnPush', async () => {
    await TestBed.configureTestingModule({
      imports: [TabsPage],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isVisitante: () => true,
            isOperador: () => false,
            isAdmin: () => false,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TabsPage);
    expect(fixture.componentInstance).toBeTruthy();
  });
});

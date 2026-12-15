import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonIcon } from '@ionic/angular';

import { AvisoEstadoComponent } from '../../components/aviso-estado/aviso-estado.component';
import { BarraNavegacionComponent } from '../../components/barra-navegacion/barra-navegacion.component';
import { FormaDecorativaComponent } from '../../components/forma-decorativa/forma-decorativa.component';
import { CONTENIDO_PUBLICO } from '../../data/contenido-publico';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrl: './login.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonHeader,
    IonContent,
    IonIcon,
    BarraNavegacionComponent,
    FormaDecorativaComponent,
    AvisoEstadoComponent,
  ],
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly contenido = CONTENIDO_PUBLICO;
  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly mostrarClave = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(4)]],
  });

  alternarClave(): void {
    this.mostrarClave.update((valor) => !valor);
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMsg.set(null);
    try {
      const res = await this.auth.login(this.form.getRawValue());
      if (res.usuario.rol === 'ADMIN') {
        await this.router.navigateByUrl('/tabs/dashboard', { replaceUrl: true });
      } else if (res.usuario.rol === 'OPERADOR') {
        await this.router.navigateByUrl('/tabs/operador', { replaceUrl: true });
      } else {
        await this.router.navigateByUrl('/tabs/catalogo', { replaceUrl: true });
      }
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.errorMsg.set(apiErr?.error?.error || this.contenido.login.errorGenerico);
    } finally {
      this.loading.set(false);
    }
  }
}

import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon } from '@ionic/angular';

@Component({
  selector: 'app-barra-navegacion',
  templateUrl: './barra-navegacion.component.html',
  styleUrl: './barra-navegacion.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IonIcon],
})
export class BarraNavegacionComponent {
  readonly titulo = input<string>('Rutas de El Oro');
  readonly modoPublico = input<boolean>(false);
  readonly vistaPublicaActual = input<'portada' | 'login' | 'register' | null>(null);
  readonly autenticado = input<boolean>(false);
  readonly enLinea = input<boolean>(true);
  readonly rutaVolver = input<string | null>(null);
  readonly textoVolver = input<string>('Volver');
  readonly usuarioNombre = input<string | null>(null);
  readonly usuarioRol = input<string | null>(null);

  readonly cerrarSesion = output<void>();
}

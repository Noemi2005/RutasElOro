import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IonIcon } from '@ionic/angular';

import type { ColorFormaDecorativa, TipoFormaDecorativa } from '../forma-decorativa/forma-decorativa.component';
import { FormaDecorativaComponent } from '../forma-decorativa/forma-decorativa.component';

@Component({
  selector: 'app-estado-vacio',
  templateUrl: './estado-vacio.component.html',
  styleUrl: './estado-vacio.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon, FormaDecorativaComponent],
})
export class EstadoVacioComponent {
  readonly titulo = input.required<string>();
  readonly mensaje = input.required<string>();
  readonly icono = input<string>('compass-outline');
  readonly textoAccion = input<string | null>(null);
  readonly formaTipo = input<TipoFormaDecorativa>('ruta');
  readonly formaColor = input<ColorFormaDecorativa>('azul-claro');

  readonly accion = output<void>();
}

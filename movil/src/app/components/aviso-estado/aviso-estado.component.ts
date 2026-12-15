import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';

export type TipoAviso = 'peligro' | 'exito' | 'info' | 'aviso';

@Component({
  selector: 'app-aviso-estado',
  templateUrl: './aviso-estado.component.html',
  styleUrl: './aviso-estado.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon],
})
export class AvisoEstadoComponent {
  readonly tipo = input<TipoAviso>('peligro');
  readonly mensaje = input<string | null>(null);
  readonly icono = input<string | null>(null);

  readonly iconoResuelto = computed(() => {
    if (this.icono()) {
      return this.icono() as string;
    }
    switch (this.tipo()) {
      case 'exito':
        return 'checkmark-circle-outline';
      case 'info':
        return 'information-circle-outline';
      case 'aviso':
        return 'warning-outline';
      default:
        return 'alert-circle-outline';
    }
  });
}

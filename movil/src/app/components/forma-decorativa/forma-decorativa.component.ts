import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type TipoFormaDecorativa = 'ruta' | 'ola' | 'espiral' | 'montana' | 'estrella' | 'sol' | 'mancha';
export type ColorFormaDecorativa = 'coral' | 'amarillo' | 'verde' | 'morado' | 'azul' | 'azul-claro';

@Component({
  selector: 'app-forma-decorativa',
  templateUrl: './forma-decorativa.component.html',
  styleUrl: './forma-decorativa.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[style.--forma-color]': 'variableColor()',
  },
})
export class FormaDecorativaComponent {
  readonly tipo = input.required<TipoFormaDecorativa>();
  readonly color = input<ColorFormaDecorativa>('azul-claro');

  readonly variableColor = computed(() => `var(--color-${this.color()})`);
}

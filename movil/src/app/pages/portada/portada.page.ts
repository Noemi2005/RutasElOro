import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonIcon } from '@ionic/angular';

import { BarraNavegacionComponent } from '../../components/barra-navegacion/barra-navegacion.component';
import { FormaDecorativaComponent } from '../../components/forma-decorativa/forma-decorativa.component';
import { CONTENIDO_PUBLICO } from '../../data/contenido-publico';

@Component({
  selector: 'app-portada',
  templateUrl: './portada.page.html',
  styleUrl: './portada.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IonHeader, IonContent, IonIcon, BarraNavegacionComponent, FormaDecorativaComponent],
})
export class PortadaPage {
  readonly contenido = CONTENIDO_PUBLICO;
}

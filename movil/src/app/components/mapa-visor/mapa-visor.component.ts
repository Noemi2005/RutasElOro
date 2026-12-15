import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { IonIcon, IonModal } from '@ionic/angular';

import { NetworkService } from '../../services/network.service';

@Component({
  selector: 'app-mapa-visor',
  templateUrl: './mapa-visor.component.html',
  styleUrl: './mapa-visor.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon, IonModal],
})
export class MapaVisorComponent {
  private readonly sanitizer = inject(DomSanitizer);
  readonly network = inject(NetworkService);

  readonly abierto = input(false);
  readonly titulo = input<string>('');
  readonly latitud = input<number | null>(null);
  readonly longitud = input<number | null>(null);
  readonly cerrado = output<void>();

  readonly coordenadas = computed(() => {
    const lat = this.latitud();
    const lon = this.longitud();
    if (lat === null || lon === null) return '';
    return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  });

  /** Mapa incrustado de OpenStreetMap (mismo documento, sin abrir pestañas). */
  readonly mapaUrl = computed(() => {
    const lat = this.latitud();
    const lon = this.longitud();
    if (lat === null || lon === null) return null;
    const dLat = 0.009;
    const dLon = 0.014;
    const bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map((valor) => valor.toFixed(6)).join('%2C');
    return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(6)}%2C${lon.toFixed(6)}`;
  });

  /** Angular exige marcar como confiable la URL que se carga en un iframe. */
  readonly mapaUrlSegura = computed(() => {
    const url = this.mapaUrl();
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });

  cerrar(): void {
    this.cerrado.emit();
  }
}

import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonHeader, IonIcon, IonToast } from '@ionic/angular';

import { BarraNavegacionComponent } from '../../components/barra-navegacion/barra-navegacion.component';
import { EstadoVacioComponent } from '../../components/estado-vacio/estado-vacio.component';
import { MapaVisorComponent } from '../../components/mapa-visor/mapa-visor.component';
import type { ItinerarioItem } from '../../models/itinerario.model';
import { AuthService } from '../../services/auth.service';
import { ItinerarioService } from '../../services/itinerario.service';
import { NetworkService } from '../../services/network.service';
import { esFechaAnteriorAHoy, fechaLocalISO } from '../../utils/fecha';

@Component({
  selector: 'app-itinerario',
  templateUrl: './itinerario.page.html',
  styleUrl: './itinerario.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    FormsModule,
    IonHeader,
    IonContent,
    IonIcon,
    IonToast,
    BarraNavegacionComponent,
    EstadoVacioComponent,
    MapaVisorComponent,
  ],
})
export class ItinerarioPage implements OnInit {
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly itinerario = inject(ItinerarioService);
  readonly network = inject(NetworkService);
  readonly toastMsg = signal<string | null>(null);
  readonly toastColor = signal<'success' | 'warning'>('success');
  readonly hoy = fechaLocalISO();
  readonly mapaItem = signal<ItinerarioItem | null>(null);

  async ngOnInit(): Promise<void> {
    await this.itinerario.load();
  }

  async guardarCambios(item: ItinerarioItem): Promise<void> {
    if (esFechaAnteriorAHoy(item.fechaTentativa)) {
      this.toastColor.set('warning');
      this.toastMsg.set('La fecha tentativa no puede ser anterior a hoy.');
      return;
    }
    await this.itinerario.actualizarItem(item.destinoId, item.fechaTentativa, Number(item.ordenVisita) || 1);
    this.toastColor.set('success');
    this.toastMsg.set('Itinerario actualizado localmente.');
  }

  async eliminar(destinoId: string): Promise<void> {
    await this.itinerario.eliminarItem(destinoId);
    this.toastColor.set('success');
    this.toastMsg.set('Destino eliminado de tu itinerario.');
  }

  abrirMapa(item: ItinerarioItem): void {
    this.mapaItem.set(item);
  }

  cerrarMapa(): void {
    this.mapaItem.set(null);
  }

  async irACatalogo(): Promise<void> {
    await this.router.navigateByUrl('/tabs/catalogo');
  }

  async cerrarSesion(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}

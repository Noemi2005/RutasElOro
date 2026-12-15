import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonHeader, IonIcon, IonModal, IonToast } from '@ionic/angular';

import { AvisoEstadoComponent } from '../../components/aviso-estado/aviso-estado.component';
import { BarraNavegacionComponent } from '../../components/barra-navegacion/barra-navegacion.component';
import { EstadoVacioComponent } from '../../components/estado-vacio/estado-vacio.component';
import { MapaVisorComponent } from '../../components/mapa-visor/mapa-visor.component';
import type { Destino, Salida } from '../../models/destino.model';
import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { ItinerarioService } from '../../services/itinerario.service';
import { NetworkService } from '../../services/network.service';
import { ReservaService } from '../../services/reserva.service';
import { esFechaAnteriorAHoy, fechaLocalISO } from '../../utils/fecha';

@Component({
  selector: 'app-destino-detalle',
  templateUrl: './destino-detalle.page.html',
  styleUrl: './destino-detalle.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    FormsModule,
    IonHeader,
    IonContent,
    IonIcon,
    IonModal,
    IonToast,
    BarraNavegacionComponent,
    AvisoEstadoComponent,
    EstadoVacioComponent,
    MapaVisorComponent,
  ],
})
export class DestinoDetallePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destinoService = inject(DestinoService);
  private readonly reservaService = inject(ReservaService);
  private readonly itinerarioService = inject(ItinerarioService);
  readonly auth = inject(AuthService);
  readonly network = inject(NetworkService);

  readonly destino = signal<Destino | null>(null);
  readonly loading = signal(false);
  readonly reservandoId = signal<string | null>(null);
  readonly fotoActiva = signal<number | null>(null);
  readonly mapaAbierto = signal(false);
  readonly imagenes = computed(() => this.destino()?.imagenes ?? []);
  readonly fotoUrl = computed(() => {
    const index = this.fotoActiva();
    return index === null ? null : (this.imagenes()[index] ?? null);
  });
  readonly toastMsg = signal<string | null>(null);
  readonly toastColor = signal<'success' | 'danger' | 'warning'>('success');

  cuposPorSalida: Record<string, number> = {};
  readonly hoy = fechaLocalISO();
  fechaTentativa = fechaLocalISO(new Date(Date.now() + 3 * 24 * 3600 * 1000));

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      await this.cargarDetalle(id);
    }
  }

  async cargarDetalle(id: string): Promise<void> {
    this.loading.set(true);
    try {
      const data = await this.destinoService.getDetalle(id);
      this.destino.set(data);
      for (const s of data.salidas || []) {
        if (!this.cuposPorSalida[s.id]) {
          this.cuposPorSalida[s.id] = 1;
        }
      }
    } catch {
      this.mostrarToast('No se pudo cargar el detalle del destino.', 'danger');
    } finally {
      this.loading.set(false);
    }
  }

  abrirFoto(index: number): void {
    this.fotoActiva.set(index);
  }

  cerrarFoto(): void {
    this.fotoActiva.set(null);
  }

  fotoAnterior(event: Event): void {
    event.stopPropagation();
    this.moverFoto(-1);
  }

  fotoSiguiente(event: Event): void {
    event.stopPropagation();
    this.moverFoto(1);
  }

  private moverFoto(delta: number): void {
    const actual = this.fotoActiva();
    const total = this.destino()?.imagenes?.length ?? 0;
    if (actual === null || total === 0) return;
    this.fotoActiva.set((actual + delta + total) % total);
  }

  abrirEnMapa(): void {
    if (!this.destino()) return;
    this.mapaAbierto.set(true);
  }

  cerrarMapa(): void {
    this.mapaAbierto.set(false);
  }

  async guardarEnItinerario(): Promise<void> {
    const d = this.destino();
    if (!d) return;
    if (esFechaAnteriorAHoy(this.fechaTentativa)) {
      this.mostrarToast('La fecha tentativa no puede ser anterior a hoy.', 'warning');
      return;
    }
    await this.itinerarioService.agregarDestino(d, this.fechaTentativa);
    this.mostrarToast('Destino guardado en tu itinerario sin conexión.', 'success');
  }

  limpiarCupos(salidaId: string, event: Event): void {
    const target = event.target as HTMLInputElement;
    const soloDigitos = target.value.replace(/[^0-9]/g, '');
    const numero = soloDigitos === '' ? 1 : Math.max(1, Number(soloDigitos));
    this.cuposPorSalida[salidaId] = numero;
    target.value = String(numero);
  }

  async reservar(salida: Salida): Promise<void> {
    if (!this.network.isOnline()) {
      this.mostrarToast('Las nuevas reservas requieren conexión con el servidor.', 'warning');
      return;
    }
    const cantidad = Number(this.cuposPorSalida[salida.id] || 1);
    if (!Number.isInteger(cantidad) || cantidad < 1) {
      this.mostrarToast('Ingresa una cantidad válida de cupos.', 'warning');
      return;
    }

    this.reservandoId.set(salida.id);
    try {
      const idempotencyKey = this.reservaService.generateIdempotencyKey(`res-${salida.id.slice(0, 8)}`);
      await this.reservaService.crearReserva(salida.id, cantidad, idempotencyKey);
      this.mostrarToast('Reserva confirmada por el servidor.', 'success');
      const d = this.destino();
      if (d) await this.cargarDetalle(d.id);
    } catch (err: unknown) {
      const apiErr = err as { status?: number; error?: { error?: string } };
      if (apiErr?.status === 409) {
        this.mostrarToast(
          apiErr.error?.error || 'Conflicto de cupos (HTTP 409): no hay disponibilidad suficiente.',
          'danger',
        );
      } else {
        this.mostrarToast(apiErr?.error?.error || 'No se pudo completar la reserva.', 'danger');
      }
      const d = this.destino();
      if (d) await this.cargarDetalle(d.id);
    } finally {
      this.reservandoId.set(null);
    }
  }

  async cerrarSesion(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private mostrarToast(msg: string, color: 'success' | 'danger' | 'warning'): void {
    this.toastColor.set(color);
    this.toastMsg.set(msg);
  }
}

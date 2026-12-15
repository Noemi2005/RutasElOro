import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonIcon, IonModal, IonToast } from '@ionic/angular';

import { AvisoEstadoComponent } from '../../components/aviso-estado/aviso-estado.component';
import { BarraNavegacionComponent } from '../../components/barra-navegacion/barra-navegacion.component';
import { EstadoVacioComponent } from '../../components/estado-vacio/estado-vacio.component';
import type { Categoria, Destino, Salida } from '../../models/destino.model';
import type { Reserva } from '../../models/reserva.model';
import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { NetworkService } from '../../services/network.service';
import { ReservaService } from '../../services/reserva.service';

@Component({
  selector: 'app-operador-destinos',
  templateUrl: './operador-destinos.page.html',
  styleUrl: './operador-destinos.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    IonHeader,
    IonContent,
    IonIcon,
    IonModal,
    IonToast,
    BarraNavegacionComponent,
    AvisoEstadoComponent,
    EstadoVacioComponent,
  ],
})
export class OperadorDestinosPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly destinoService = inject(DestinoService);
  private readonly reservaService = inject(ReservaService);
  readonly auth = inject(AuthService);
  readonly network = inject(NetworkService);

  readonly destinos = signal<Destino[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  readonly loading = signal(false);
  readonly showDestinoForm = signal(false);
  readonly editingDestinoId = signal<string | null>(null);
  readonly salidaDestinoId = signal<string | null>(null);
  readonly salidaDestinoTitulo = computed(
    () => this.destinos().find((d) => d.id === this.salidaDestinoId())?.titulo ?? '',
  );
  readonly reservasSalida = signal<{ salida: Salida; reservas: Reserva[] } | null>(null);
  readonly reservasSalidaTitulo = computed(() => {
    const salida = this.reservasSalida()?.salida;
    return this.destinos().find((d) => d.id === salida?.destino_id)?.titulo ?? '';
  });
  readonly toastMsg = signal<string | null>(null);
  readonly toastColor = signal<'success' | 'danger'>('success');

  readonly destinoForm = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(3)]],
    canton: ['Zaruma', [Validators.required]],
    categoriaId: [1, [Validators.required]],
    imagenUrl: [
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80',
      [Validators.required],
    ],
    latitud: [-3.6914, [Validators.required, Validators.min(-90), Validators.max(90)]],
    longitud: [-79.6117, [Validators.required, Validators.min(-180), Validators.max(180)]],
    descripcion: ['', [Validators.required, Validators.minLength(10)]],
  });

  readonly salidaForm = this.fb.nonNullable.group({
    fechaSalida: ['', [Validators.required]],
    fechaCierreReservas: ['', [Validators.required]],
    capacidadTotal: [8, [Validators.required, Validators.min(1)]],
  });

  async ngOnInit(): Promise<void> {
    await this.cargarDatos();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.cargarDatos();
  }

  async cargarDatos(): Promise<void> {
    this.loading.set(true);
    try {
      const [dests, cats] = await Promise.all([
        this.destinoService.getMisDestinos(),
        this.destinoService.getCategorias(),
      ]);
      this.destinos.set(dests);
      this.categorias.set(cats);
      if (cats.length > 0 && !this.editingDestinoId()) {
        this.destinoForm.patchValue({ categoriaId: cats[0].id });
      }
    } catch {
      this.mostrarToast('No se pudieron cargar tus destinos.', 'danger');
    } finally {
      this.loading.set(false);
    }
  }

  async guardarDestino(): Promise<void> {
    if (this.destinoForm.invalid) {
      this.destinoForm.markAllAsTouched();
      return;
    }
    const raw = this.destinoForm.getRawValue();
    try {
      const editId = this.editingDestinoId();
      if (editId) {
        await this.destinoService.updateDestino(editId, {
          ...raw,
          categoriaId: Number(raw.categoriaId),
          latitud: Number(raw.latitud),
          longitud: Number(raw.longitud),
        });
        this.mostrarToast('Destino actualizado correctamente.', 'success');
      } else {
        await this.destinoService.createDestino({
          ...raw,
          categoriaId: Number(raw.categoriaId),
          latitud: Number(raw.latitud),
          longitud: Number(raw.longitud),
        });
        this.mostrarToast('Destino creado en estado BORRADOR.', 'success');
      }
      this.showDestinoForm.set(false);
      this.editingDestinoId.set(null);
      await this.cargarDatos();
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.mostrarToast(apiErr?.error?.error || 'Error al guardar el destino.', 'danger');
    }
  }

  async enviarARevision(d: Destino): Promise<void> {
    try {
      await this.destinoService.enviarARevision(d.id);
      this.mostrarToast('Destino enviado a revisión del administrador.', 'success');
      await this.cargarDatos();
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.mostrarToast(apiErr?.error?.error || 'No se pudo enviar a revisión.', 'danger');
    }
  }

  abrirNuevaSalida(destinoId: string): void {
    this.salidaDestinoId.set(destinoId);
    const salidaDef = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString().slice(0, 16);
    const cierreDef = new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString().slice(0, 16);
    this.salidaForm.setValue({
      fechaSalida: salidaDef,
      fechaCierreReservas: cierreDef,
      capacidadTotal: 8,
    });
  }

  cerrarNuevaSalida(): void {
    this.salidaDestinoId.set(null);
  }

  cerrarReservasSalida(): void {
    this.reservasSalida.set(null);
  }

  async guardarSalida(): Promise<void> {
    if (this.salidaForm.invalid || !this.salidaDestinoId()) {
      this.salidaForm.markAllAsTouched();
      return;
    }
    const raw = this.salidaForm.getRawValue();
    try {
      await this.destinoService.createSalida(this.salidaDestinoId()!, {
        fechaSalida: new Date(raw.fechaSalida).toISOString(),
        fechaCierreReservas: new Date(raw.fechaCierreReservas).toISOString(),
        capacidadTotal: Number(raw.capacidadTotal),
      });
      this.mostrarToast('Salida programada correctamente.', 'success');
      this.cerrarNuevaSalida();
      await this.cargarDatos();
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.mostrarToast(apiErr?.error?.error || 'Error al programar salida.', 'danger');
    }
  }

  async verReservasSalida(salida: Salida): Promise<void> {
    try {
      const reservas = await this.reservaService.getReservasBySalida(salida.id);
      this.reservasSalida.set({ salida, reservas });
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.mostrarToast(apiErr?.error?.error || 'No se pudieron cargar las reservas.', 'danger');
    }
  }

  salidaYaInicio(salida: Salida): boolean {
    return new Date() >= new Date(salida.fecha_salida);
  }

  async marcarAsistencia(reserva: Reserva): Promise<void> {
    try {
      await this.reservaService.marcarAsistencia(reserva.id);
      this.mostrarToast('Asistencia registrada correctamente.', 'success');
      const current = this.reservasSalida();
      if (current) {
        await this.verReservasSalida(current.salida);
      }
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.mostrarToast(apiErr?.error?.error || 'No se pudo marcar asistencia.', 'danger');
    }
  }

  async irANuevoDestino(): Promise<void> {
    await this.router.navigateByUrl('/destino-form');
  }

  async cerrarSesion(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private mostrarToast(msg: string, color: 'success' | 'danger'): void {
    this.toastColor.set(color);
    this.toastMsg.set(msg);
  }
}

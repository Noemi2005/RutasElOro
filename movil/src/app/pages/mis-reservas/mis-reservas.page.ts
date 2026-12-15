import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonHeader, IonIcon, IonModal, IonRefresher, IonRefresherContent, IonToast } from '@ionic/angular';

import { AvisoEstadoComponent } from '../../components/aviso-estado/aviso-estado.component';
import { BarraNavegacionComponent } from '../../components/barra-navegacion/barra-navegacion.component';
import { EstadoVacioComponent } from '../../components/estado-vacio/estado-vacio.component';
import type { ResenaPendiente } from '../../models/resena.model';
import type { Reserva } from '../../models/reserva.model';
import { AuthService } from '../../services/auth.service';
import { NetworkService } from '../../services/network.service';
import { ResenaService } from '../../services/resena.service';
import { ReservaService } from '../../services/reserva.service';

@Component({
  selector: 'app-mis-reservas',
  templateUrl: './mis-reservas.page.html',
  styleUrl: './mis-reservas.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    IonHeader,
    IonContent,
    IonIcon,
    IonModal,
    IonRefresher,
    IonRefresherContent,
    IonToast,
    BarraNavegacionComponent,
    AvisoEstadoComponent,
    EstadoVacioComponent,
  ],
})
export class MisReservasPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly reservaService = inject(ReservaService);
  readonly auth = inject(AuthService);
  readonly resenaService = inject(ResenaService);
  readonly network = inject(NetworkService);

  readonly reservas = signal<Reserva[]>([]);
  readonly loading = signal(false);
  readonly selectedReserva = signal<Reserva | null>(null);
  readonly editingResenaId = signal<string | null>(null);
  readonly editingPendingKey = signal<string | null>(null);
  readonly toastMsg = signal<string | null>(null);
  readonly toastColor = signal<'success' | 'danger' | 'warning'>('success');

  readonly resenaForm = this.fb.nonNullable.group({
    calificacion: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    comentario: ['', [Validators.required, Validators.minLength(5)]],
  });

  async ngOnInit(): Promise<void> {
    await this.resenaService.loadQueue();
    await this.cargarReservas();
  }

  async cargarReservas(): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.reservaService.getMisReservas();
      this.reservas.set(list);
    } catch {
      this.mostrarToast(
        'Sin conexión con el servidor. Puedes gestionar tus reseñas pendientes en la cola local.',
        'warning',
      );
    } finally {
      this.loading.set(false);
    }
  }

  async onRefresh(event: CustomEvent): Promise<void> {
    await this.cargarReservas();
    (event.target as HTMLIonRefresherElement).complete();
  }

  puedeCancelar(reserva: Reserva): boolean {
    if (reserva.estado !== 'CONFIRMADA' || !reserva.fecha_cierre_reservas) return false;
    return new Date() < new Date(reserva.fecha_cierre_reservas);
  }

  async cancelar(reserva: Reserva): Promise<void> {
    if (!this.network.isOnline()) {
      this.mostrarToast('Requiere conexión para cancelar la reserva.', 'warning');
      return;
    }
    try {
      const res = await this.reservaService.cancelarReserva(reserva.id);
      this.mostrarToast(
        res.alreadyCanceled
          ? 'La reserva ya estaba cancelada (sin cambios duplicados).'
          : 'Reserva cancelada y cupos liberados.',
        'success',
      );
      await this.cargarReservas();
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.mostrarToast(apiErr?.error?.error || 'No se pudo cancelar la reserva.', 'danger');
    }
  }

  abrirFormularioResena(reserva: Reserva): void {
    this.selectedReserva.set(reserva);
    this.editingPendingKey.set(null);
    if (reserva.resena_id) {
      this.editingResenaId.set(reserva.resena_id);
      this.resenaForm.setValue({
        calificacion: reserva.resena_calificacion || 5,
        comentario: reserva.resena_comentario || '',
      });
    } else {
      this.editingResenaId.set(null);
      this.resenaForm.reset({ calificacion: 5, comentario: '' });
    }
  }

  corregirPendiente(item: ResenaPendiente): void {
    this.editingPendingKey.set(item.idempotencyKey);
    this.editingResenaId.set(null);
    this.selectedReserva.set({
      id: item.reservaId,
      salida_id: '',
      visitante_id: '',
      cantidad_cupos: 1,
      estado: 'ASISTIDA',
      created_at: item.updatedAt,
      destino_titulo: item.destinoTitulo,
    });
    this.resenaForm.setValue({
      calificacion: item.calificacion,
      comentario: item.comentario,
    });
  }

  cerrarFormulario(): void {
    this.selectedReserva.set(null);
    this.editingResenaId.set(null);
    this.editingPendingKey.set(null);
  }

  async enviarResena(): Promise<void> {
    if (this.resenaForm.invalid) {
      this.resenaForm.markAllAsTouched();
      return;
    }
    const reserva = this.selectedReserva();
    if (!reserva) return;
    const { calificacion, comentario } = this.resenaForm.getRawValue();

    const editId = this.editingResenaId();
    if (editId) {
      if (!this.network.isOnline()) {
        this.mostrarToast('La edición de reseñas sincronizadas se realiza en línea.', 'warning');
        return;
      }
      try {
        await this.resenaService.editarResenaOnline(editId, Number(calificacion), comentario);
        this.mostrarToast('Reseña actualizada en línea.', 'success');
        this.cerrarFormulario();
        await this.cargarReservas();
      } catch (err: unknown) {
        const apiErr = err as { error?: { error?: string } };
        this.mostrarToast(apiErr?.error?.error || 'No se pudo actualizar la reseña.', 'danger');
      }
      return;
    }

    const result = await this.resenaService.enviarOEncolarResena({
      reservaId: reserva.id,
      destinoTitulo: reserva.destino_titulo || 'Destino',
      calificacion: Number(calificacion),
      comentario,
      existingKey: this.editingPendingKey() || undefined,
    });

    this.mostrarToast(
      result.message,
      result.status === 'SINCRONIZADA' ? 'success' : result.status === 'PENDIENTE' ? 'warning' : 'danger',
    );
    this.cerrarFormulario();
    if (result.status === 'SINCRONIZADA') {
      await this.cargarReservas();
    }
  }

  async reintentarCola(): Promise<void> {
    await this.resenaService.sincronizarCola();
    this.mostrarToast('Sincronización de cola ejecutada.', 'success');
    await this.cargarReservas();
  }

  async reintentarItem(item: ResenaPendiente): Promise<void> {
    const res = await this.resenaService.intentarEnvio(item);
    this.mostrarToast(
      res.message,
      res.status === 'SINCRONIZADA' ? 'success' : res.status === 'PENDIENTE' ? 'warning' : 'danger',
    );
    if (res.status === 'SINCRONIZADA') {
      await this.cargarReservas();
    }
  }

  async irACatalogo(): Promise<void> {
    await this.router.navigateByUrl('/tabs/catalogo');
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

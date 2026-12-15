import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonIcon, IonToast } from '@ionic/angular';

import { AvisoEstadoComponent } from '../../components/aviso-estado/aviso-estado.component';
import { BarraNavegacionComponent } from '../../components/barra-navegacion/barra-navegacion.component';
import { EstadoVacioComponent } from '../../components/estado-vacio/estado-vacio.component';
import type { Destino } from '../../models/destino.model';
import type { ResenaAdmin } from '../../models/resena.model';
import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { NetworkService } from '../../services/network.service';
import { ResenaService } from '../../services/resena.service';

@Component({
  selector: 'app-admin-revision',
  templateUrl: './admin-revision.page.html',
  styleUrl: './admin-revision.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    IonHeader,
    IonContent,
    IonIcon,
    IonToast,
    BarraNavegacionComponent,
    AvisoEstadoComponent,
    EstadoVacioComponent,
  ],
})
export class AdminRevisionPage implements OnInit {
  private readonly router = inject(Router);
  private readonly destinoService = inject(DestinoService);
  private readonly resenaService = inject(ResenaService);
  readonly auth = inject(AuthService);
  readonly network = inject(NetworkService);

  readonly vista = signal<'destinos' | 'resenas'>('destinos');
  readonly destinos = signal<Destino[]>([]);
  readonly resenas = signal<ResenaAdmin[]>([]);
  readonly loading = signal(false);
  readonly toastMsg = signal<string | null>(null);
  readonly toastColor = signal<'success' | 'danger'>('success');

  motivoPorDestino: Record<string, string> = {};
  motivoPorResena: Record<string, string> = {};

  async ngOnInit(): Promise<void> {
    await this.cargarTodo();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.cargarTodo();
  }

  async cargarTodo(): Promise<void> {
    this.loading.set(true);
    try {
      const [dests, revs] = await Promise.all([
        this.destinoService.getAdminDestinos(),
        this.resenaService.getAdminResenas(),
      ]);
      this.destinos.set(dests);
      this.resenas.set(revs);
    } catch {
      this.mostrarToast('Error al cargar datos de administración.', 'danger');
    } finally {
      this.loading.set(false);
    }
  }

  async aprobar(d: Destino): Promise<void> {
    try {
      await this.destinoService.aprobarDestino(d.id);
      this.mostrarToast(`Destino "${d.titulo}" publicado en el catálogo.`, 'success');
      await this.cargarTodo();
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.mostrarToast(apiErr?.error?.error || 'No se pudo aprobar.', 'danger');
    }
  }

  async devolver(d: Destino): Promise<void> {
    const motivo = (this.motivoPorDestino[d.id] || '').trim();
    if (!motivo) {
      this.mostrarToast('Ingresa un motivo para devolver a borrador.', 'danger');
      return;
    }
    try {
      await this.destinoService.devolverDestino(d.id, motivo);
      this.mostrarToast(`Destino "${d.titulo}" devuelto a borrador.`, 'success');
      await this.cargarTodo();
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.mostrarToast(apiErr?.error?.error || 'No se pudo devolver.', 'danger');
    }
  }

  async archivar(d: Destino): Promise<void> {
    const motivo = (this.motivoPorDestino[d.id] || '').trim();
    if (!motivo) {
      this.mostrarToast('Ingresa un motivo para archivar el destino.', 'danger');
      return;
    }
    try {
      await this.destinoService.archivarDestino(d.id, motivo);
      this.mostrarToast(`Destino "${d.titulo}" archivado.`, 'success');
      await this.cargarTodo();
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.mostrarToast(apiErr?.error?.error || 'No se pudo archivar.', 'danger');
    }
  }

  async ocultarResena(r: ResenaAdmin): Promise<void> {
    const motivo = (this.motivoPorResena[r.id] || '').trim();
    if (!motivo) {
      this.mostrarToast('Ingresa un motivo para ocultar la reseña.', 'danger');
      return;
    }
    try {
      await this.resenaService.ocultarResena(r.id, motivo);
      this.mostrarToast('Reseña ocultada y excluida del promedio.', 'success');
      await this.cargarTodo();
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.mostrarToast(apiErr?.error?.error || 'No se pudo ocultar la reseña.', 'danger');
    }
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

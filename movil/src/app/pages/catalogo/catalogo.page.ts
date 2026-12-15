import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonIcon, IonRefresher, IonRefresherContent } from '@ionic/angular';

import { AvisoEstadoComponent } from '../../components/aviso-estado/aviso-estado.component';
import { BarraNavegacionComponent } from '../../components/barra-navegacion/barra-navegacion.component';
import { EstadoVacioComponent } from '../../components/estado-vacio/estado-vacio.component';
import type { Categoria, Destino } from '../../models/destino.model';
import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { NetworkService } from '../../services/network.service';

@Component({
  selector: 'app-catalogo',
  templateUrl: './catalogo.page.html',
  styleUrl: './catalogo.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    IonHeader,
    IonContent,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    BarraNavegacionComponent,
    EstadoVacioComponent,
    AvisoEstadoComponent,
  ],
})
export class CatalogoPage implements OnInit {
  readonly auth = inject(AuthService);
  readonly network = inject(NetworkService);
  private readonly destinoService = inject(DestinoService);
  private readonly router = inject(Router);

  readonly destinos = signal<Destino[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  readonly cantones = signal<string[]>([]);
  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);

  readonly page = signal(1);
  readonly totalPages = signal(1);
  readonly total = signal(0);

  filtroTexto = '';
  filtroCanton = '';
  filtroCategoriaId: number | null = null;
  private textoTimer?: ReturnType<typeof setTimeout>;

  async ngOnInit(): Promise<void> {
    await this.cargarFiltros();
    await this.cargarCatalogo(1);
  }

  async cargarFiltros(): Promise<void> {
    try {
      const [cats, cants] = await Promise.all([this.destinoService.getCategorias(), this.destinoService.getCantones()]);
      this.categorias.set(cats);
      this.cantones.set(cants);
    } catch {
      // Silencioso en modo sin conexión
    }
  }

  async cargarCatalogo(targetPage = 1): Promise<void> {
    this.loading.set(true);
    this.errorMsg.set(null);
    try {
      const res = await this.destinoService.getCatalogo({
        page: targetPage,
        limit: 6,
        canton: this.filtroCanton || undefined,
        categoriaId: this.filtroCategoriaId,
        q: this.filtroTexto || undefined,
      });
      this.destinos.set(res.items);
      this.page.set(res.pagination.page);
      this.totalPages.set(res.pagination.totalPages || 1);
      this.total.set(res.pagination.total);
    } catch {
      this.errorMsg.set('No se pudo cargar el catálogo. Si estás sin conexión, consulta tu pestaña de Itinerario.');
    } finally {
      this.loading.set(false);
    }
  }

  async onRefresh(event: CustomEvent): Promise<void> {
    await this.cargarCatalogo(1);
    (event.target as HTMLIonRefresherElement).complete();
  }

  onTextoChange(valor: string): void {
    this.filtroTexto = valor ?? '';
    if (this.textoTimer) {
      clearTimeout(this.textoTimer);
    }
    this.textoTimer = setTimeout(() => {
      void this.cargarCatalogo(1);
    }, 300);
  }

  onCantonChange(valor: string): void {
    this.filtroCanton = valor ?? '';
    void this.cargarCatalogo(1);
  }

  onCategoriaChange(valor: number | string | null): void {
    this.filtroCategoriaId = valor === null || valor === undefined || valor === '' ? null : Number(valor);
    void this.cargarCatalogo(1);
  }

  async limpiarFiltros(): Promise<void> {
    this.filtroTexto = '';
    this.filtroCanton = '';
    this.filtroCategoriaId = null;
    await this.cargarCatalogo(1);
  }

  async cerrarSesion(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}

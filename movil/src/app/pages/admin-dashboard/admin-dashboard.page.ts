import type { AfterViewInit, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonHeader, IonIcon, IonProgressBar } from '@ionic/angular';
import { Chart, registerables } from 'chart.js';

import { BarraNavegacionComponent } from '../../components/barra-navegacion/barra-navegacion.component';
import type { IndicadoresResponse } from '../../models/indicadores.model';
import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { IndicadoresService } from '../../services/indicadores.service';
import { NetworkService } from '../../services/network.service';

Chart.register(...registerables);

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.page.html',
  styleUrl: './admin-dashboard.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IonHeader, IonContent, IonIcon, IonProgressBar, BarraNavegacionComponent],
})
export class AdminDashboardPage implements OnInit, AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly indicadoresService = inject(IndicadoresService);
  private readonly destinoService = inject(DestinoService);
  readonly auth = inject(AuthService);
  readonly network = inject(NetworkService);

  @ViewChild('reservasCanvas') reservasCanvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('ocupacionCanvas') ocupacionCanvasRef?: ElementRef<HTMLCanvasElement>;

  readonly indicadores = signal<IndicadoresResponse | null>(null);
  readonly cantones = signal<string[]>([]);
  readonly loading = signal(false);

  filtroCanton = '';
  filtroFechaDesde = '';
  filtroFechaHasta = '';

  private reservasChart?: Chart;
  private ocupacionChart?: Chart;

  async ngOnInit(): Promise<void> {
    try {
      const cants = await this.destinoService.getCantones();
      this.cantones.set(cants);
    } catch {
      // Ignorar si falla carga inicial de cantones
    }
    await this.cargarIndicadores();
  }

  ngAfterViewInit(): void {
    const data = this.indicadores();
    if (data) {
      this.renderCharts(data);
    }
  }

  ngOnDestroy(): void {
    this.reservasChart?.destroy();
    this.ocupacionChart?.destroy();
  }

  async cargarIndicadores(): Promise<void> {
    this.loading.set(true);
    try {
      const data = await this.indicadoresService.getIndicadores({
        canton: this.filtroCanton || undefined,
        fechaDesde: this.filtroFechaDesde ? this.inicioDelDia(this.filtroFechaDesde) : undefined,
        fechaHasta: this.filtroFechaHasta ? this.finDelDia(this.filtroFechaHasta) : undefined,
      });
      this.indicadores.set(data);
      this.renderCharts(data);
    } finally {
      this.loading.set(false);
    }
  }

  onCantonChange(valor: string): void {
    this.filtroCanton = valor ?? '';
    void this.cargarIndicadores();
  }

  onFechaDesdeChange(valor: string): void {
    this.filtroFechaDesde = valor ?? '';
    void this.cargarIndicadores();
  }

  onFechaHastaChange(valor: string): void {
    this.filtroFechaHasta = valor ?? '';
    void this.cargarIndicadores();
  }

  private inicioDelDia(fecha: string): string {
    const [y, m, d] = fecha.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
  }

  private finDelDia(fecha: string): string {
    const [y, m, d] = fecha.split('-').map(Number);
    return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
  }

  async limpiarFiltros(): Promise<void> {
    this.filtroCanton = '';
    this.filtroFechaDesde = '';
    this.filtroFechaHasta = '';
    await this.cargarIndicadores();
  }

  async cerrarSesion(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private leerToken(nombre: string, respaldo: string): string {
    if (typeof document === 'undefined') {
      return respaldo;
    }
    const valor = getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
    return valor || respaldo;
  }

  private renderCharts(data: IndicadoresResponse): void {
    const colorAzul = this.leerToken('--color-azul', '#71aaed');
    const colorVerde = this.leerToken('--color-verde', '#a8f172');
    const colorCoral = this.leerToken('--color-coral', '#f17171');
    const colorAccion = this.leerToken('--color-accion', '#2a62ba');
    const colorBordeSuave = this.leerToken('--color-borde-suave', '#d5d9e2');
    const colorTexto = this.leerToken('--color-texto', '#1a1a1a');

    // 1. Gráfica de barras 2D: Reservas por estado
    const reservasCanvas = this.reservasCanvasRef?.nativeElement;
    if (reservasCanvas) {
      this.reservasChart?.destroy();
      this.reservasChart = new Chart(reservasCanvas, {
        type: 'bar',
        data: {
          labels: ['Confirmadas', 'Asistidas', 'Canceladas'],
          datasets: [
            {
              label: 'Reservas',
              data: [
                data.reservasPorEstado.CONFIRMADA,
                data.reservasPorEstado.ASISTIDA,
                data.reservasPorEstado.CANCELADA,
              ],
              backgroundColor: [colorAzul, colorVerde, colorCoral],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          plugins: {
            legend: { display: false },
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: { stepSize: 1, color: colorTexto },
            },
            x: {
              ticks: { color: colorTexto },
            },
          },
        },
      });
    }

    // 2. Gráfica de dona 2D: Cupos ocupados vs disponibles
    const ocupacionCanvas = this.ocupacionCanvasRef?.nativeElement;
    if (ocupacionCanvas) {
      this.ocupacionChart?.destroy();
      const disponibles = Math.max(0, data.capacidadTotal - data.cuposOcupados);
      this.ocupacionChart = new Chart(ocupacionCanvas, {
        type: 'doughnut',
        data: {
          labels: ['Ocupados (Confirmados + Asistidos)', 'Disponibles'],
          datasets: [
            {
              data: data.capacidadTotal > 0 ? [data.cuposOcupados, disponibles] : [0, 1],
              backgroundColor:
                data.capacidadTotal > 0 ? [colorAccion, colorBordeSuave] : [colorBordeSuave, colorBordeSuave],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          plugins: {
            legend: { position: 'bottom', labels: { color: colorTexto } },
          },
        },
      });
    }
  }
}

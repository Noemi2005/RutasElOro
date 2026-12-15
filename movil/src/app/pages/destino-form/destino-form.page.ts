import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import type { FormArray, FormControl } from '@angular/forms';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonHeader, IonIcon, IonToast } from '@ionic/angular';

import { AvisoEstadoComponent } from '../../components/aviso-estado/aviso-estado.component';
import { BarraNavegacionComponent } from '../../components/barra-navegacion/barra-navegacion.component';
import type { Categoria } from '../../models/destino.model';
import { AuthService } from '../../services/auth.service';
import { DestinoService } from '../../services/destino.service';
import { NetworkService } from '../../services/network.service';

@Component({
  selector: 'app-destino-form',
  templateUrl: './destino-form.page.html',
  styleUrl: './destino-form.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonContent,
    IonIcon,
    IonToast,
    BarraNavegacionComponent,
    AvisoEstadoComponent,
  ],
})
export class DestinoFormPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destinoService = inject(DestinoService);
  readonly auth = inject(AuthService);
  readonly network = inject(NetworkService);

  readonly destinoId = signal<string | null>(null);
  readonly categorias = signal<Categoria[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly toastMsg = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(3)]],
    canton: ['Zaruma', [Validators.required]],
    categoriaId: [1, [Validators.required]],
    imagenes: this.fb.array<FormControl<string>>([
      this.fb.nonNullable.control(
        'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80',
        [Validators.required],
      ),
    ]),
    latitud: [-3.6914, [Validators.required, Validators.min(-90), Validators.max(90)]],
    longitud: [-79.6117, [Validators.required, Validators.min(-180), Validators.max(180)]],
    descripcion: ['', [Validators.required, Validators.minLength(10)]],
    estado: ['PUBLICADO' as 'BORRADOR' | 'PUBLICADO'],
  });

  get imagenesArray(): FormArray<FormControl<string>> {
    return this.form.controls.imagenes;
  }

  get backUrl(): string {
    return this.auth.isAdmin() ? '/tabs/admin-revision' : '/tabs/operador';
  }

  agregarImagen(url = ''): void {
    this.imagenesArray.push(this.fb.nonNullable.control(url, [Validators.required]));
  }

  eliminarImagen(index: number): void {
    if (this.imagenesArray.length <= 1) {
      return;
    }
    this.imagenesArray.removeAt(index);
  }

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    this.destinoId.set(id);
    this.loading.set(true);
    try {
      const cats = await this.destinoService.getCategorias();
      this.categorias.set(cats);
      if (cats.length > 0 && !id) {
        this.form.patchValue({ categoriaId: cats[0].id });
      }

      if (id) {
        const d = await this.destinoService.getDetalle(id);
        const imgs = Array.isArray(d.imagenes) && d.imagenes.length > 0 ? d.imagenes : [d.imagen_url];

        this.imagenesArray.clear();
        for (const url of imgs) {
          this.agregarImagen(url);
        }

        this.form.patchValue({
          titulo: d.titulo,
          canton: d.canton,
          categoriaId: d.categoria_id,
          latitud: d.latitud,
          longitud: d.longitud,
          descripcion: d.descripcion,
          estado: d.estado === 'PUBLICADO' ? 'PUBLICADO' : 'BORRADOR',
        });
      }
    } catch {
      this.errorMsg.set('No se pudo cargar la información del destino.');
    } finally {
      this.loading.set(false);
    }
  }

  async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const imagenesLimpias = raw.imagenes.map((u) => u.trim()).filter((u) => u.length > 0);
    if (imagenesLimpias.length === 0) {
      this.errorMsg.set('Debes agregar al menos una URL de imagen válida.');
      return;
    }

    this.saving.set(true);
    this.errorMsg.set(null);

    try {
      const id = this.destinoId();
      if (id) {
        await this.destinoService.updateDestino(id, {
          titulo: raw.titulo,
          canton: raw.canton,
          categoriaId: Number(raw.categoriaId),
          imagenUrl: imagenesLimpias[0],
          imagenes: imagenesLimpias,
          latitud: Number(raw.latitud),
          longitud: Number(raw.longitud),
          descripcion: raw.descripcion,
        });
      } else {
        await this.destinoService.createDestino({
          titulo: raw.titulo,
          canton: raw.canton,
          categoriaId: Number(raw.categoriaId),
          imagenUrl: imagenesLimpias[0],
          imagenes: imagenesLimpias,
          latitud: Number(raw.latitud),
          longitud: Number(raw.longitud),
          descripcion: raw.descripcion,
          ...(this.auth.isAdmin() ? { estado: raw.estado } : {}),
        });
      }
      await this.router.navigateByUrl(this.backUrl, { replaceUrl: true });
    } catch (err: unknown) {
      const apiErr = err as { error?: { error?: string } };
      this.errorMsg.set(apiErr?.error?.error || 'No se pudo guardar el destino.');
    } finally {
      this.saving.set(false);
    }
  }

  async cancelar(): Promise<void> {
    await this.router.navigateByUrl(this.backUrl);
  }

  async cerrarSesion(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}

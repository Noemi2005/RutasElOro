import { Injectable, effect, inject, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

import type { Destino } from '../models/destino.model';
import type { ItinerarioItem } from '../models/itinerario.model';

import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class ItinerarioService {
  private readonly auth = inject(AuthService);

  readonly items = signal<ItinerarioItem[]>([]);
  readonly lastUpdated = signal<string | null>(null);

  constructor() {
    effect(() => {
      const user = this.auth.usuario();
      if (user) {
        this.load(user.id);
      } else {
        this.items.set([]);
        this.lastUpdated.set(null);
      }
    });
  }

  private storageKey(userId: string): string {
    return `rutas_el_oro:${userId}:itinerario`;
  }

  async load(userId?: string): Promise<ItinerarioItem[]> {
    const uid = userId || this.auth.usuario()?.id;
    if (!uid) {
      this.items.set([]);
      this.lastUpdated.set(null);
      return [];
    }
    const { value } = await Preferences.get({ key: this.storageKey(uid) });
    if (!value) {
      this.items.set([]);
      this.lastUpdated.set(null);
      return [];
    }
    try {
      const parsed = JSON.parse(value) as { items: ItinerarioItem[]; lastUpdated: string };
      const sorted = [...(parsed.items || [])].sort((a, b) => a.ordenVisita - b.ordenVisita);
      this.items.set(sorted);
      this.lastUpdated.set(parsed.lastUpdated || null);
      return sorted;
    } catch {
      this.items.set([]);
      this.lastUpdated.set(null);
      return [];
    }
  }

  private async save(items: ItinerarioItem[]): Promise<void> {
    const uid = this.auth.usuario()?.id;
    const now = new Date().toISOString();
    const sorted = [...items].sort((a, b) => a.ordenVisita - b.ordenVisita);
    this.items.set(sorted);
    this.lastUpdated.set(now);
    if (!uid) return;
    await Preferences.set({
      key: this.storageKey(uid),
      value: JSON.stringify({ items: sorted, lastUpdated: now }),
    });
  }

  async agregarDestino(destino: Destino, fechaTentativa: string): Promise<void> {
    const current = this.items();
    const exists = current.find((i) => i.destinoId === destino.id);
    const now = new Date().toISOString();

    if (exists) {
      const updated = current.map((i) => (i.destinoId === destino.id ? { ...i, fechaTentativa, updatedAt: now } : i));
      await this.save(updated);
      return;
    }

    const nextOrder = current.length > 0 ? Math.max(...current.map((i) => i.ordenVisita)) + 1 : 1;
    const newItem: ItinerarioItem = {
      destinoId: destino.id,
      titulo: destino.titulo,
      canton: destino.canton,
      categoriaNombre: destino.categoria_nombre || 'Turismo',
      imagenUrl: destino.imagen_url,
      latitud: destino.latitud,
      longitud: destino.longitud,
      fechaTentativa,
      ordenVisita: nextOrder,
      updatedAt: now,
    };
    await this.save([...current, newItem]);
  }

  async actualizarItem(destinoId: string, fechaTentativa: string, ordenVisita: number): Promise<void> {
    const now = new Date().toISOString();
    const updated = this.items().map((i) =>
      i.destinoId === destinoId ? { ...i, fechaTentativa, ordenVisita: Math.max(1, ordenVisita), updatedAt: now } : i,
    );
    await this.save(updated);
  }

  async eliminarItem(destinoId: string): Promise<void> {
    const filtered = this.items().filter((i) => i.destinoId !== destinoId);
    await this.save(filtered);
  }
}

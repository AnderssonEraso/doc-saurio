import { Injectable, computed, inject, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';
import { UserGender, getDisplayName } from '../models/user.model';

export interface Colleague {
  id: string;
  displayName: string;
  specialty: string;
  avatarUrl?: string;
}

export interface Friendship {
  id: string;
  status: 'pending' | 'accepted';
  /** true si la solicitud la envió el usuario actual */
  sentByMe: boolean;
  createdAt: string;
  colleague: Colleague;
}

interface ProfileRow {
  id: string;
  name: string;
  specialty: string | null;
  avatar_url: string | null;
  gender: string | null;
  use_alias: boolean | null;
  alias: string | null;
}

@Injectable({ providedIn: 'root' })
export class FriendsService {
  private readonly supabase = inject(SupabaseService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  private readonly all = signal<{ owner: string; list: Friendship[] }>({ owner: '', list: [] });
  readonly isLoading = signal(false);

  /** Solo relaciones del usuario en sesión (evita mostrar las de una cuenta anterior). */
  private readonly mine = computed(() =>
    this.all().owner === this.auth.currentUser()?.id ? this.all().list : []
  );
  readonly friends = computed(() => this.mine().filter(f => f.status === 'accepted'));
  readonly received = computed(() => this.mine().filter(f => f.status === 'pending' && !f.sentByMe));
  readonly sent = computed(() => this.mine().filter(f => f.status === 'pending' && f.sentByMe));

  /** Devuelve false si no se pudo cargar (el error ya se avisó). */
  async load(): Promise<boolean> {
    const me = this.auth.currentUser()?.id;
    if (!me) return false;
    this.isLoading.set(true);
    try {
      const { data, error } = await this.supabase.client
        .from('friendships')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;

      const otherId = (r: { requester_id: string; addressee_id: string }) =>
        r.requester_id === me ? r.addressee_id : r.requester_id;
      const profiles = new Map<string, Colleague>();
      if (data.length) {
        const res = await this.supabase.client
          .from('profiles')
          .select('id, name, specialty, avatar_url, gender, use_alias, alias')
          .in('id', data.map(otherId));
        if (res.error) throw res.error;
        res.data.forEach(p => profiles.set(p.id, this.toColleague(p)));
      }

      this.all.set({
        owner: me,
        list: data.map(r => ({
          id: r.id,
          status: r.status,
          sentByMe: r.requester_id === me,
          createdAt: r.created_at,
          colleague: profiles.get(otherId(r)) ?? { id: otherId(r), displayName: 'Usuario no disponible', specialty: '' },
        })),
      });
      return true;
    } catch (err: unknown) {
      this.toast.error('Error', 'No se pudieron cargar tus amigos: ' + this.message(err));
      return false;
    } finally {
      this.isLoading.set(false);
    }
  }

  relationWith(userId: string): Friendship | undefined {
    return this.mine().find(f => f.colleague.id === userId);
  }

  /** Busca por nombre o correo exacto (mínimo 3 caracteres). Devuelve null si falla. */
  async search(text: string): Promise<Colleague[] | null> {
    const { data, error } = await this.supabase.client.rpc('search_colleagues', { search_text: text.trim() });
    if (error) {
      this.toast.error('Error', 'No se pudo buscar: ' + error.message);
      return null;
    }
    return (data ?? []).map(p => this.toColleague(p));
  }

  async sendRequest(to: Colleague): Promise<void> {
    const me = this.auth.currentUser()?.id;
    if (!me) return;
    const { error } = await this.supabase.client
      .from('friendships')
      .insert({ requester_id: me, addressee_id: to.id });
    if (error?.code === '23505') {
      this.toast.info('Ya existe una solicitud', `Revisa tus solicitudes con ${to.displayName}`);
    } else if (error) {
      this.toast.error('No se pudo enviar', error.message);
    } else {
      this.toast.success('Solicitud enviada', `${to.displayName} podrá aceptarla desde su cuenta`);
    }
    await this.load();
  }

  async accept(f: Friendship): Promise<void> {
    const { data, error } = await this.supabase.client
      .from('friendships')
      .update({ status: 'accepted' })
      .eq('id', f.id)
      .select('id');
    if (error) {
      this.toast.error('No se pudo aceptar', error.message);
    } else if (!data.length) {
      this.toast.info('Solicitud no disponible', 'La solicitud fue cancelada');
    } else {
      this.toast.success('Solicitud aceptada', `Tú y ${f.colleague.displayName} ya pueden ver sus esquemas compartidos`);
    }
    await this.load();
  }

  /** Rechaza, cancela o elimina la relación. */
  async remove(f: Friendship): Promise<void> {
    const { error } = await this.supabase.client.from('friendships').delete().eq('id', f.id);
    if (error) {
      this.toast.error('Error', error.message);
    } else {
      const title = f.status === 'accepted' ? 'Amistad eliminada' : f.sentByMe ? 'Solicitud cancelada' : 'Solicitud rechazada';
      this.toast.info(title, f.colleague.displayName);
    }
    await this.load();
  }

  private toColleague(p: ProfileRow): Colleague {
    return {
      id: p.id,
      displayName: getDisplayName({
        name: p.name,
        gender: (p.gender ?? 'unspecified') as UserGender,
        useAlias: p.use_alias ?? false,
        alias: p.alias ?? undefined,
      }),
      specialty: p.specialty ?? '',
      avatarUrl: p.avatar_url ?? undefined,
    };
  }

  private message(err: unknown): string {
    return (err as { message?: string } | null)?.message ?? 'Error desconocido';
  }
}

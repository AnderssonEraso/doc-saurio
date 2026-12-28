import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { Disease } from '../../../core/models/disease.model';
import { Treatment } from '../../../core/models/treatment.model';
import { FriendsService } from '../../../core/services/friends.service';
import { SharingService } from '../../../core/services/sharing.service';
import { UserAvatarComponent } from '../../../shared/components/user-avatar.component';

/** Elige a qué amigos se les comparte una patología (uno o varios esquemas). */
@Component({
  selector: 'app-share-modal',
  standalone: true,
  imports: [UserAvatarComponent],
  template: `
    <div class="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm flex p-3 sm:p-4" (click)="onOverlay($event)">
      <div role="dialog" aria-modal="true" aria-labelledby="share-title" class="m-auto bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92dvh]">
        <div class="px-5 py-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 flex items-center justify-between gap-3 shrink-0">
          <div class="min-w-0">
            <h2 id="share-title" class="text-white font-bold text-base truncate">Compartir {{ disease().name }}</h2>
            <p class="text-violet-100 text-xs truncate">{{ treatments().length === 1 ? 'Esquema: ' + treatments()[0].name : treatments().length + ' esquemas' }}, con recomendaciones y notas clínicas</p>
          </div>
          <button type="button" (click)="closed.emit()" aria-label="Cerrar" class="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 shrink-0 cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
        </div>

        <div class="overflow-y-auto p-5 space-y-2">
          @if (loading()) {
            <p class="text-center text-xs text-slate-500 py-8"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Cargando...</p>
          } @else if (friends.friends().length) {
            <p class="text-xs font-semibold text-slate-700">¿A quién se lo quieres enviar?</p>
            @for (f of friends.friends(); track f.id) {
              <label class="flex items-center gap-3 px-3 py-2.5 border rounded-xl cursor-pointer" [class]="selected().has(f.colleague.id) ? 'border-violet-400 bg-violet-50' : 'border-slate-200'">
                <input type="checkbox" class="w-4 h-4 shrink-0 accent-violet-600" [checked]="selected().has(f.colleague.id)" (change)="toggle(f.colleague.id)" />
                <app-user-avatar [url]="f.colleague.avatarUrl" [name]="f.colleague.displayName" class="w-9 h-9 text-base border border-slate-200" />
                <span class="min-w-0 flex-1">
                  <span class="block text-sm font-semibold text-slate-800 truncate">{{ f.colleague.displayName }}</span>
                  <span class="block text-[11px] text-slate-500 truncate">{{ f.colleague.specialty }}</span>
                </span>
                @if (alreadyHas().has(f.colleague.id)) { <span class="text-[11px] font-semibold text-emerald-700 shrink-0">Ya lo tiene</span> }
              </label>
            }
            @if (alreadyHas().size) {
              <p class="text-[11px] text-slate-500 leading-relaxed">Al compartir de nuevo también se actualiza la copia de quienes ya lo tienen.</p>
            }
          } @else {
            <div class="text-center py-6">
              <p class="text-sm font-semibold text-slate-700">Aún no tienes amigos agregados</p>
              <p class="text-xs text-slate-500 mt-1 mb-4">Envía una solicitud a la persona con quien quieres compartir. Cuando la acepte, podrás elegirla aquí.</p>
              <button type="button" (click)="openFriends.emit()" class="px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg cursor-pointer"><i class="fa-solid fa-user-plus mr-1"></i>Enviar solicitud</button>
            </div>
          }
        </div>

        @if (!loading() && friends.friends().length) {
          <div class="px-5 py-3 border-t border-slate-100 flex items-center justify-between gap-2 shrink-0">
            <button type="button" (click)="openFriends.emit()" class="text-xs font-semibold text-violet-700 hover:underline cursor-pointer"><i class="fa-solid fa-user-plus mr-1"></i>Agregar amigo</button>
            <button type="button" (click)="share()" [disabled]="busy() || !selected().size" class="px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg disabled:opacity-50 disabled:cursor-default cursor-pointer">
              <i class="fa-solid fa-share-nodes mr-1"></i>{{ selected().size > 1 ? 'Compartir con ' + selected().size + ' personas' : 'Compartir' }}
            </button>
          </div>
        }
      </div>
    </div>
  `,
})
export class ShareModalComponent implements OnInit {
  readonly disease = input.required<Disease>();
  readonly treatments = input.required<Treatment[]>();
  readonly closed = output<void>();
  readonly openFriends = output<void>();

  readonly friends = inject(FriendsService);
  private readonly sharing = inject(SharingService);

  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly selected = signal<ReadonlySet<string>>(new Set());

  /** Amigos que ya tienen todos los esquemas que se van a compartir. */
  readonly alreadyHas = computed(() => {
    const lists = this.treatments().map(t => this.sharing.recipientsOf(t.id));
    return new Set((lists[0] ?? []).filter(id => lists.every(l => l.includes(id))));
  });

  async ngOnInit(): Promise<void> {
    await Promise.all([this.friends.load(), this.sharing.load()]);
    this.loading.set(false);
  }

  toggle(id: string): void {
    const next = new Set(this.selected());
    if (!next.delete(id)) next.add(id);
    this.selected.set(next);
  }

  async share(): Promise<void> {
    const people = this.friends.friends().map(f => f.colleague).filter(c => this.selected().has(c.id));
    if (!people.length || this.busy()) return;
    this.busy.set(true);
    const ok = await this.sharing.shareTreatments(this.disease(), this.treatments(), people);
    this.busy.set(false);
    if (ok) this.closed.emit();
  }

  onOverlay(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.closed.emit();
  }
}

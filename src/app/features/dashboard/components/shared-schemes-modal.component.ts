import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Disease } from '../../../core/models/disease.model';
import { Treatment } from '../../../core/models/treatment.model';
import { SharedScheme, SharingService } from '../../../core/services/sharing.service';
import { MedicalDataService } from '../../../core/services/medical-data.service';
import { AuthService } from '../../../core/services/auth.service';
import { FriendsService } from '../../../core/services/friends.service';
import { RichTextPipe } from '../../../shared/pipes/rich-text.pipe';

@Component({
  selector: 'app-shared-schemes-modal',
  standalone: true,
  imports: [RichTextPipe, CommonModule, FormsModule],
  template: `
    <div class="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm flex p-3 sm:p-4" (click)="onOverlay($event)">
      <div class="m-auto bg-white rounded-2xl w-full max-w-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92dvh]" (click)="$event.stopPropagation()">
        <div class="px-5 py-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center shrink-0"><i class="fa-solid fa-people-arrows text-white text-sm"></i></div>
            <div class="min-w-0">
              <h2 class="text-white font-bold text-base">Esquemas compartidos</h2>
              <p class="text-violet-100 text-xs truncate">Lo que te enviaron tus amigos y lo que tú compartiste</p>
            </div>
          </div>
          <button type="button" (click)="closed.emit()" class="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 shrink-0 cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
        </div>

        <!-- Compartir el esquema activo -->
        <div class="px-5 py-3 border-b border-slate-100 bg-violet-50/50 shrink-0">
          @if (medical.activeDisease() && medical.activeTreatment()) {
            <div class="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
              <p class="text-xs text-slate-600 min-w-0">
                Tu esquema activo:
                <b class="text-slate-800">{{ medical.activeDisease()!.name }}</b> ·
                <span class="truncate">{{ medical.activeTreatment()!.name }}</span>
              </p>
              <button type="button" (click)="shareActive()" [disabled]="busy()" class="px-3 py-1.5 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg disabled:opacity-60 cursor-pointer shrink-0">
                <i class="fa-solid fa-share-nodes mr-1"></i>Compartir con...
              </button>
            </div>
          } @else {
            <p class="text-xs text-slate-500">Selecciona una patología y un esquema en el panel para poder compartirlo.</p>
          }
          <button type="button" (click)="openFriends.emit()" class="mt-1.5 text-xs font-semibold text-violet-700 hover:underline cursor-pointer">
            <i class="fa-solid fa-user-group mr-1"></i>{{ friends.friends().length ? 'Administrar amigos (' + friends.friends().length + ')' : 'Agrega amigos para poder compartir con ellos' }}
          </button>
        </div>

        <div class="px-5 pt-3 shrink-0">
          <div class="relative">
            <i class="fa-solid fa-magnifying-glass absolute left-3 top-3 text-xs text-slate-400"></i>
            <input type="text" [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Buscar por patología, CIE-10, esquema o autor..." class="w-full pl-8 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none" />
          </div>
          <div class="flex gap-1.5 mt-2 text-xs">
            <button type="button" (click)="onlyMine.set(false)" [class]="!onlyMine() ? 'chip on' : 'chip'">Todos ({{ sharing.schemes().length }})</button>
            <button type="button" (click)="onlyMine.set(true)" [class]="onlyMine() ? 'chip on' : 'chip'">Los míos</button>
          </div>
        </div>

        <div class="overflow-y-auto p-5 space-y-3">
          @if (sharing.isLoading() && !sharing.schemes().length) {
            <p class="text-center text-xs text-slate-400 py-8"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Cargando...</p>
          }

          @for (s of filtered(); track s.id) {
            <div class="border border-slate-200 rounded-xl p-4 hover:border-violet-300 transition">
              <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5 mb-1">
                    <span class="font-mono text-[11px] font-bold text-teal-700 bg-teal-100/70 px-1.5 py-0.5 rounded">{{ s.diseaseCode || 'S/C' }}</span>
                    <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full text-white" [style.background-color]="s.categoryColor"><i class="fa-solid mr-1" [ngClass]="s.categoryIcon"></i>{{ s.categoryName }}</span>
                  </div>
                  <h3 class="text-sm font-bold text-slate-800">{{ s.diseaseName }}</h3>
                  <p class="text-xs text-sky-700 font-semibold"><i class="fa-solid fa-file-prescription mr-1"></i>{{ s.treatmentName }} <span class="text-slate-400 font-normal">· {{ s.duration }}</span></p>
                  <p class="text-[11px] text-slate-500 mt-1">
                    <i class="fa-solid fa-user-doctor mr-1"></i>{{ s.authorName }}@if (s.authorSpecialty) { · {{ s.authorSpecialty }} }
                    · {{ s.updatedAt | date: 'dd/MM/yyyy' }} · {{ s.recommendations.length }} recomendaciones · {{ s.importCount }} importaciones
                  </p>
                  @if (s.userId === auth.currentUser()?.id) {
                    <div class="flex flex-wrap items-center gap-1 mt-1.5 text-[11px]">
                      <span class="text-slate-500">Compartido con:</span>
                      @for (id of s.recipientIds; track id) {
                        <span class="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full bg-violet-50 text-violet-800 font-semibold">
                          {{ friendName(id) }}
                          <button type="button" (click)="removeRecipient(s, id)" [disabled]="busy()" [attr.aria-label]="'Dejar de compartir con ' + friendName(id)" title="Dejar de compartir" class="w-4 h-4 rounded-full hover:bg-violet-200 cursor-pointer"><i class="fa-solid fa-xmark text-[10px]"></i></button>
                        </span>
                      } @empty { <span class="font-semibold text-amber-700">nadie todavía</span> }
                    </div>
                  }
                </div>
                <div class="flex sm:flex-col gap-2 shrink-0">
                  <button type="button" (click)="importIt(s)" [disabled]="busy()" class="flex-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg disabled:opacity-60 cursor-pointer">
                    <i class="fa-solid fa-download mr-1"></i>Importar
                  </button>
                  <button type="button" (click)="toggle(s.id)" class="flex-1 px-3 py-1.5 text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer">
                    <i class="fa-regular fa-eye mr-1"></i>{{ expanded() === s.id ? 'Ocultar' : 'Vista previa' }}
                  </button>
                  @if (s.userId === auth.currentUser()?.id || auth.isAdmin()) {
                    <button type="button" (click)="unshare(s)" class="px-3 py-1.5 text-xs font-semibold text-rose-600 border border-rose-200 hover:bg-rose-50 rounded-lg cursor-pointer">
                      <i class="fa-regular fa-trash-can mr-1"></i>Retirar
                    </button>
                  }
                </div>
              </div>

              @if (expanded() === s.id) {
                <div class="mt-3 pt-3 border-t border-slate-100 space-y-3">
                  <div>
                    <p class="text-[11px] font-bold uppercase text-slate-500 mb-1">Prescripción</p>
                    <div class="rich-content text-xs text-slate-700 bg-slate-50 rounded-lg p-3" [innerHTML]="s.regimen | richText"></div>
                  </div>
                  @for (r of s.recommendations; track $index) {
                    <div>
                      <p class="text-[11px] font-bold uppercase text-slate-500 mb-1">{{ r.title }}</p>
                      <div class="rich-content text-xs text-slate-600 bg-slate-50 rounded-lg p-3 max-h-48 overflow-y-auto" [innerHTML]="r.description | richText"></div>
                    </div>
                  }
                </div>
              }
            </div>
          } @empty {
            @if (!sharing.isLoading()) {
              <div class="text-center py-10">
                <i class="fa-solid fa-people-arrows text-3xl text-slate-300 mb-2"></i>
                <p class="text-xs font-semibold text-slate-600">{{ onlyMine() ? 'Aún no has compartido esquemas' : 'No hay esquemas compartidos que coincidan' }}</p>
                <p class="text-[11px] text-slate-400 mt-1">Comparte el primero desde el botón de arriba.</p>
              </div>
            }
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .chip { padding: 0.25rem 0.7rem; border-radius: 9999px; background: #f1f5f9; color: #475569; font-weight: 600; cursor: pointer; }
    .chip.on { background: #6d28d9; color: #fff; }
  `],
})
export class SharedSchemesModalComponent implements OnInit {
  readonly closed = output<void>();
  readonly openFriends = output<void>();
  readonly share = output<{ disease: Disease; treatments: Treatment[] }>();
  readonly friends = inject(FriendsService);
  readonly sharing = inject(SharingService);
  readonly medical = inject(MedicalDataService);
  readonly auth = inject(AuthService);

  readonly query = signal('');
  readonly onlyMine = signal(false);
  readonly expanded = signal<string | null>(null);
  readonly busy = signal(false);

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const me = this.auth.currentUser()?.id;
    return this.sharing.schemes().filter(s => {
      if (this.onlyMine() && s.userId !== me) return false;
      if (!q) return true;
      return [s.diseaseName, s.diseaseCode, s.treatmentName, s.authorName, s.categoryName]
        .some(v => v.toLowerCase().includes(q));
    });
  });

  ngOnInit(): void {
    this.sharing.load();
    this.friends.load();
  }

  toggle(id: string): void {
    this.expanded.set(this.expanded() === id ? null : id);
  }

  shareActive(): void {
    const disease = this.medical.activeDisease();
    const treatment = this.medical.activeTreatment();
    if (disease && treatment) this.share.emit({ disease, treatments: [treatment] });
  }

  async removeRecipient(s: SharedScheme, userId: string): Promise<void> {
    if (!confirm(`¿Dejar de compartir "${s.diseaseName} · ${s.treatmentName}" con ${this.friendName(userId)}?`)) return;
    this.busy.set(true);
    await this.sharing.removeRecipient(s.id, userId);
    this.busy.set(false);
  }

  friendName(userId: string): string {
    return this.friends.relationWith(userId)?.colleague.displayName ?? 'Usuario no disponible';
  }

  async importIt(s: SharedScheme): Promise<void> {
    this.busy.set(true);
    const ok = await this.sharing.importScheme(s);
    this.busy.set(false);
    if (ok) this.closed.emit();
  }

  async unshare(s: SharedScheme): Promise<void> {
    if (!confirm(`¿Retirar "${s.diseaseName} · ${s.treatmentName}" de la biblioteca compartida?`)) return;
    await this.sharing.unshare(s.id);
  }

  onOverlay(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.closed.emit();
  }
}

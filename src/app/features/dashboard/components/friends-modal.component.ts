import { Component, OnInit, inject, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Colleague, FriendsService, Friendship } from '../../../core/services/friends.service';
import { UserAvatarComponent } from '../../../shared/components/user-avatar.component';

type FriendsTab = 'friends' | 'requests' | 'search';

@Component({
  selector: 'app-friends-modal',
  standalone: true,
  imports: [NgTemplateOutlet, FormsModule, UserAvatarComponent],
  template: `
    <div class="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm flex p-3 sm:p-4" (click)="onOverlay($event)">
      <div class="m-auto bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92dvh]">
        <div class="px-5 py-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center shrink-0"><i class="fa-solid fa-user-group text-white text-sm"></i></div>
            <div class="min-w-0">
              <h2 class="text-white font-bold text-base">Amigos</h2>
              <p class="text-violet-100 text-xs truncate">Envía una solicitud para poder compartir esquemas con esa persona</p>
            </div>
          </div>
          <button type="button" (click)="closed.emit()" aria-label="Cerrar" class="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 shrink-0 cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
        </div>

        <div class="flex flex-wrap gap-1.5 px-5 py-3 border-b border-slate-100 text-xs shrink-0">
          <button type="button" (click)="tab.set('friends')" [class]="tab() === 'friends' ? 'chip on' : 'chip'">Mis amigos ({{ friends.friends().length }})</button>
          <button type="button" (click)="tab.set('requests')" [class]="tab() === 'requests' ? 'chip on' : 'chip'">Solicitudes ({{ friends.received().length }})</button>
          <button type="button" (click)="tab.set('search')" [class]="tab() === 'search' ? 'chip on' : 'chip'"><i class="fa-solid fa-user-plus mr-1"></i>Agregar</button>
        </div>

        <ng-template #person let-c>
          <app-user-avatar [url]="c.avatarUrl" [name]="c.displayName" class="w-9 h-9 text-base border border-slate-200" />
          <div class="min-w-0 flex-1">
            <p class="text-sm font-semibold text-slate-800 truncate">{{ c.displayName }}</p>
            <p class="text-[11px] text-slate-500 truncate">{{ c.specialty }}</p>
          </div>
        </ng-template>

        <div class="overflow-y-auto p-5 space-y-2 min-h-48">
          @if (friends.isLoading() && tab() !== 'search' && !friends.friends().length && !friends.received().length && !friends.sent().length) {
            <p class="empty"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Cargando...</p>
          } @else {
            @switch (tab()) {
              @case ('friends') {
                @for (f of friends.friends(); track f.id) {
                  <div class="row">
                    <ng-container [ngTemplateOutlet]="person" [ngTemplateOutletContext]="{ $implicit: f.colleague }" />
                    <button type="button" (click)="unfriend(f)" [disabled]="busy()" class="btn danger">Eliminar</button>
                  </div>
                } @empty {
                  <p class="empty">Aún no tienes amigos agregados. Búscalos en «Agregar».</p>
                }
              }
              @case ('requests') {
                <p class="head">Recibidas</p>
                @for (f of friends.received(); track f.id) {
                  <div class="row">
                    <ng-container [ngTemplateOutlet]="person" [ngTemplateOutletContext]="{ $implicit: f.colleague }" />
                    <button type="button" (click)="run(friends.accept(f))" [disabled]="busy()" class="btn main">Aceptar</button>
                    <button type="button" (click)="run(friends.remove(f))" [disabled]="busy()" class="btn">Rechazar</button>
                  </div>
                } @empty { <p class="empty small">No tienes solicitudes por responder.</p> }
                <p class="head">Enviadas</p>
                @for (f of friends.sent(); track f.id) {
                  <div class="row">
                    <ng-container [ngTemplateOutlet]="person" [ngTemplateOutletContext]="{ $implicit: f.colleague }" />
                    <button type="button" (click)="run(friends.remove(f))" [disabled]="busy()" class="btn">Cancelar</button>
                  </div>
                } @empty { <p class="empty small">No tienes solicitudes enviadas pendientes.</p> }
              }
              @case ('search') {
                <form (ngSubmit)="search()" class="flex gap-2 mb-3">
                  <input type="search" name="q" [(ngModel)]="query" aria-label="Buscar colega" placeholder="Nombre o correo completo" class="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none" />
                  <button type="submit" [disabled]="busy() || query.trim().length < 3" class="btn main"><i class="fa-solid fa-magnifying-glass mr-1"></i>Buscar</button>
                </form>
                @for (c of results(); track c.id) {
                  <div class="row">
                    <ng-container [ngTemplateOutlet]="person" [ngTemplateOutletContext]="{ $implicit: c }" />
                    @if (friends.relationWith(c.id); as rel) {
                      @if (rel.status === 'accepted') {
                        <span class="tag">Ya son amigos</span>
                      } @else if (rel.sentByMe) {
                        <span class="tag">Solicitud enviada</span>
                      } @else {
                        <button type="button" (click)="run(friends.accept(rel))" [disabled]="busy()" class="btn main">Aceptar</button>
                      }
                    } @else {
                      <button type="button" (click)="run(friends.sendRequest(c))" [disabled]="busy()" class="btn main">Enviar solicitud</button>
                    }
                  </div>
                } @empty {
                  <p class="empty">{{ results() ? 'No se encontraron colegas con esos datos.' : 'Escribe al menos 3 letras del nombre o el correo completo.' }}</p>
                }
              }
            }
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .chip { padding: 0.25rem 0.7rem; border-radius: 9999px; background: #f1f5f9; color: #475569; font-weight: 600; cursor: pointer; }
    .chip.on { background: #6d28d9; color: #fff; }
    .row { display: flex; align-items: center; gap: 0.6rem; padding: 0.6rem 0.75rem; border: 1px solid #e2e8f0; border-radius: 0.75rem; }
    .btn { flex-shrink: 0; padding: 0.4rem 0.7rem; font-size: 0.75rem; font-weight: 600; color: #475569; border: 1px solid #e2e8f0; border-radius: 0.5rem; cursor: pointer; }
    .btn:hover { background: #f8fafc; }
    .btn:disabled { opacity: 0.6; cursor: default; }
    .btn.main { background: #6d28d9; border-color: #6d28d9; color: #fff; }
    .btn.danger { color: #e11d48; border-color: #fecdd3; }
    .tag { flex-shrink: 0; font-size: 0.7rem; font-weight: 600; color: #64748b; }
    .head { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; color: #64748b; padding-top: 0.25rem; }
    .empty { text-align: center; font-size: 0.75rem; color: #64748b; padding: 2rem 0; }
    .empty.small { padding: 0.75rem 0; }
  `],
})
export class FriendsModalComponent implements OnInit {
  readonly closed = output<void>();
  readonly friends = inject(FriendsService);

  readonly tab = signal<FriendsTab>('friends');
  readonly busy = signal(false);
  /** null = todavía no se ha buscado */
  readonly results = signal<Colleague[] | null>(null);
  query = '';

  async ngOnInit(): Promise<void> {
    if (this.friends.received().length) this.tab.set('requests');
    await this.friends.load();
  }

  async search(): Promise<void> {
    if (this.query.trim().length < 3) return;
    this.busy.set(true);
    this.results.set(await this.friends.search(this.query));
    this.busy.set(false);
  }

  async run(action: Promise<void>): Promise<void> {
    this.busy.set(true);
    await action;
    this.busy.set(false);
  }

  async unfriend(f: Friendship): Promise<void> {
    if (!confirm(`¿Eliminar a ${f.colleague.displayName} de tus amigos? Se retirarán los esquemas que se hayan compartido entre ustedes.`)) return;
    await this.run(this.friends.remove(f));
  }

  onOverlay(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.closed.emit();
  }
}

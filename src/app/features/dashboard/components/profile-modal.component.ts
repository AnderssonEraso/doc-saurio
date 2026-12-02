import { AVATAR_CATEGORIES } from '../../../core/data/avatars';
import { Component, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { UserGender, getDisplayName } from '../../../core/models/user.model';
import { UserAvatarComponent } from '../../../shared/components/user-avatar.component';

@Component({
  selector: 'app-profile-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, UserAvatarComponent],
  template: `
    <div
      class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      (click)="onOverlayClick($event)"
    >
      <div
        class="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-100 overflow-hidden max-h-[92vh] flex flex-col"
        (click)="$event.stopPropagation()"
      >
        <!-- Header -->
        <div class="bg-gradient-to-r from-teal-600 to-emerald-600 px-6 py-4 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center">
              <i class="fa-solid fa-user-gear text-white text-sm"></i>
            </div>
            <div>
              <h2 class="text-white font-bold text-base">Mi Perfil</h2>
              <p class="text-teal-100 text-xs">Foto, datos personales y contraseña</p>
            </div>
          </div>
          <button
            type="button"
            (click)="closed.emit()"
            class="text-white/70 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 flex items-center justify-center transition-all cursor-pointer"
          >
            <i class="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        <div class="overflow-y-auto px-6 py-5 space-y-6">
          <!-- Foto -->
          <div class="flex items-center gap-4">
            <app-user-avatar
              [url]="auth.currentUser()?.avatarUrl"
              [name]="auth.currentUser()?.name ?? ''"
              class="w-20 h-20 text-[2.5rem] border-2 border-slate-200"
            />
            <div class="min-w-0">
              <p class="text-sm font-bold text-slate-900 truncate">{{ previewName() }}</p>
              <p class="text-xs text-slate-500 truncate mb-2">{{ auth.currentUser()?.email }}</p>
              <div class="flex flex-wrap gap-2">
                <button
                  type="button"
                  (click)="showPicker.set(!showPicker())"
                  class="px-3 py-1.5 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white rounded-lg cursor-pointer"
                >
                  <i class="fa-solid fa-images mr-1"></i>{{ showPicker() ? 'Cerrar galería' : 'Cambiar avatar' }}
                </button>
                @if (auth.currentUser()?.avatarUrl) {
                  <button
                    type="button"
                    (click)="auth.removeAvatar()"
                    class="px-3 py-1.5 text-xs font-semibold text-rose-600 border border-rose-200 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    <i class="fa-solid fa-trash mr-1"></i>Quitar
                  </button>
                }
              </div>
              <p class="text-[10px] text-slate-400 mt-1.5">PNG, JPG o WEBP · máx. 2 MB</p>
              <input #fileInput type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="onFileSelected($event)" />
            </div>
          </div>

          <!-- Galería de avatares (estilo Netflix) -->
          @if (showPicker()) {
            <div class="rounded-2xl bg-slate-900 p-4 -mx-1 space-y-4">
              <div>
                <p class="text-white font-bold text-sm">Elige tu avatar</p>
                <p class="text-slate-400 text-[11px]">Escoge uno de la galería o sube tu propia foto</p>
              </div>

              <div>
                <p class="text-slate-200 text-xs font-bold mb-2">Tu foto</p>
                <button
                  type="button"
                  (click)="fileInput.click()"
                  [disabled]="auth.isLoading()"
                  class="avatar-tile upload"
                  title="Subir una imagen desde tu equipo"
                >
                  <span class="w-full h-full flex flex-col items-center justify-center gap-1 text-slate-300">
                    <i class="fa-solid fa-cloud-arrow-up text-xl"></i>
                    <span class="text-[10px] font-semibold leading-tight">Subir<br />foto</span>
                  </span>
                </button>
                <span class="text-[10px] text-slate-500 ml-3 align-middle">PNG, JPG o WEBP · máx. 2 MB</span>
              </div>

              @for (cat of categories; track cat.title) {
                <div>
                  <p class="text-slate-200 text-xs font-bold mb-2">{{ cat.title }}</p>
                  <div class="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                    @for (av of cat.avatars; track av.id) {
                      <button
                        type="button"
                        (click)="pickAvatar(av.url)"
                        [disabled]="auth.isLoading()"
                        [class.selected]="auth.currentUser()?.avatarUrl === av.url"
                        class="avatar-tile"
                        [title]="av.label"
                      >
                        <img [src]="av.url" [alt]="av.label" class="w-full h-full object-cover" draggable="false" />
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          }

          <!-- Datos personales -->
          <form class="space-y-4" (submit)="saveProfile($event)">
            <h3 class="text-xs font-bold text-slate-500 uppercase tracking-wide">Información personal</h3>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Nombre completo</label>
              <input type="text" [(ngModel)]="form.name" name="name" required class="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Especialidad</label>
                <input type="text" [(ngModel)]="form.specialty" name="specialty" class="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Teléfono</label>
                <input type="tel" [(ngModel)]="form.phone" name="phone" class="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Género</label>
              <div class="grid grid-cols-3 gap-2">
                @for (g of genders; track g.value) {
                  <button
                    type="button"
                    (click)="form.gender = g.value"
                    [class]="form.gender === g.value
                      ? 'ring-2 ring-teal-500 bg-teal-50 border-teal-400 text-teal-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'"
                    class="px-2 py-2.5 border rounded-lg text-xs font-semibold transition cursor-pointer"
                  >
                    <i class="fa-solid mr-1" [ngClass]="g.icon"></i>{{ g.label }}
                  </button>
                }
              </div>
              @if (form.gender === 'male') {
                <p class="text-[11px] text-slate-500 mt-1.5">Se mostrará como <b>Dr.</b></p>
              } @else if (form.gender === 'female') {
                <p class="text-[11px] text-slate-500 mt-1.5">Se mostrará como <b>Dra.</b></p>
              }
            </div>

            @if (form.gender === 'unspecified') {
              <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <label class="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="form.useAlias" name="useAlias" class="accent-teal-600 w-4 h-4" />
                  Usar un alias antes de mi nombre
                </label>
                @if (form.useAlias) {
                  <input
                    type="text"
                    [(ngModel)]="form.alias"
                    name="alias"
                    maxlength="12"
                    placeholder="ej. Dr(a)., Mx., Lic."
                    class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  />
                } @else {
                  <p class="text-[11px] text-slate-500">Solo se mostrará tu nombre, sin alias.</p>
                }
              </div>
            }

            <div class="text-xs text-slate-500">
              Vista previa: <span class="font-semibold text-slate-800">{{ previewName() }}</span>
            </div>

            <button
              type="submit"
              [disabled]="auth.isLoading()"
              class="w-full px-4 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 text-white rounded-xl font-semibold text-sm hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60 transition cursor-pointer"
            >
              <i class="fa-solid fa-floppy-disk mr-1"></i>Guardar cambios
            </button>
          </form>

          <!-- Contraseña -->
          <form class="space-y-3 pt-4 border-t border-slate-100" (submit)="savePassword($event)">
            <h3 class="text-xs font-bold text-slate-500 uppercase tracking-wide">Cambiar contraseña</h3>
            <input type="password" [(ngModel)]="pwd.current" name="current" autocomplete="current-password" placeholder="Contraseña actual" class="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
            <input type="password" [(ngModel)]="pwd.next" name="next" autocomplete="new-password" placeholder="Nueva contraseña (mín. 6)" class="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
            <input type="password" [(ngModel)]="pwd.confirm" name="confirm" autocomplete="new-password" placeholder="Confirmar nueva contraseña" class="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none" />
            <button
              type="submit"
              [disabled]="auth.isLoading() || !pwd.current || !pwd.next"
              class="w-full px-4 py-2.5 bg-slate-900 text-white rounded-xl font-semibold text-sm hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
            >
              <i class="fa-solid fa-key mr-1"></i>Actualizar contraseña
            </button>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .avatar-tile {
      flex: 0 0 auto;
      width: 4.5rem;
      height: 4.5rem;
      border-radius: 0.75rem;
      overflow: hidden;
      border: 3px solid transparent;
      cursor: pointer;
      transition: transform 0.15s, border-color 0.15s;
    }
    .avatar-tile:hover:not(:disabled) { transform: scale(1.08); border-color: #cbd5e1; }
    .avatar-tile.selected { border-color: #fff; box-shadow: 0 0 0 2px #14b8a6; }
    .avatar-tile.upload { border: 2px dashed #64748b; background: #1e293b; vertical-align: middle; }
    .avatar-tile:disabled { opacity: 0.5; cursor: wait; }
  `],
})
export class ProfileModalComponent {
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  readonly closed = output<void>();

  readonly genders: { value: UserGender; label: string; icon: string }[] = [
    { value: 'male', label: 'Masculino', icon: 'fa-mars' },
    { value: 'female', label: 'Femenino', icon: 'fa-venus' },
    { value: 'unspecified', label: 'Prefiero no decir', icon: 'fa-user' },
  ];

  form = (() => {
    const u = this.auth.currentUser();
    return {
      name: u?.name ?? '',
      specialty: u?.specialty ?? '',
      phone: u?.phone ?? '',
      gender: (u?.gender ?? 'unspecified') as UserGender,
      useAlias: u?.useAlias ?? false,
      alias: u?.alias ?? '',
    };
  })();

  pwd = { current: '', next: '', confirm: '' };

  readonly categories = AVATAR_CATEGORIES;
  readonly showPicker = signal(false);

  async pickAvatar(url: string): Promise<void> {
    if (this.auth.currentUser()?.avatarUrl === url) return;
    await this.auth.selectPresetAvatar(url);
  }

  previewName(): string {
    return getDisplayName(this.form);
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closed.emit();
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) await this.auth.uploadAvatar(file);
  }

  async saveProfile(event: Event): Promise<void> {
    event.preventDefault();
    await this.auth.updateProfile(this.form);
  }

  async savePassword(event: Event): Promise<void> {
    event.preventDefault();
    if (this.pwd.next !== this.pwd.confirm) {
      this.toast.warning('No coinciden', 'La confirmación no coincide con la nueva contraseña');
      return;
    }
    const ok = await this.auth.changePassword(this.pwd.current, this.pwd.next);
    if (ok) this.pwd = { current: '', next: '', confirm: '' };
  }
}

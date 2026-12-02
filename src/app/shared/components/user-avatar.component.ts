import { Component, input } from '@angular/core';

/** Muestra la foto de perfil o, si no hay, un ícono por defecto. El tamaño se controla con clases del host. */
@Component({
  selector: 'app-user-avatar',
  standalone: true,
  host: { class: 'inline-flex shrink-0 rounded-full overflow-hidden' },
  template: `
    @if (url()) {
      <img [src]="url()" [alt]="name()" class="w-full h-full object-cover" />
    } @else {
      <span class="w-full h-full flex items-center justify-center bg-teal-100 text-teal-600">
        <i class="fa-solid fa-user-doctor" [style.font-size.em]="0.5"></i>
      </span>
    }
  `,
})
export class UserAvatarComponent {
  url = input<string | null | undefined>(null);
  name = input<string>('');
}

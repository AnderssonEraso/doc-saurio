import { Pipe, PipeTransform, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { sanitizeRichHtml, toHtml } from '../../core/utils/rich-text';

/**
 * Convierte texto plano antiguo o HTML del editor en HTML seguro para mostrar.
 * Es un pipe puro a propósito: devolver un SafeHtml nuevo en cada detección de cambios
 * hace que Angular reescriba el innerHTML y el usuario pierda el texto seleccionado.
 */
@Pipe({ name: 'richText', standalone: true })
export class RichTextPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(value: string | null | undefined): SafeHtml {
    // Se limpia con una lista blanca propia (conserva colores, resaltado y alineación)
    return this.sanitizer.bypassSecurityTrustHtml(sanitizeRichHtml(toHtml(value)));
  }
}

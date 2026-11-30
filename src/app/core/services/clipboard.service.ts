import { Injectable } from '@angular/core';
import { Disease } from '../models/disease.model';
import { Treatment } from '../models/treatment.model';
import { Recommendation } from '../models/recommendation.model';
import { ToastService } from './toast.service';
import { hasText, toHtml, toPlainText } from '../utils/rich-text';

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

@Injectable({
  providedIn: 'root',
})
export class ClipboardService {
  constructor(private toast: ToastService) {}

  private async writeText(text: string, title: string, subtitle: string): Promise<boolean> {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for non-secure or restricted contexts
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }

      this.toast.success(title, subtitle, 'fa-copy');
      return true;
    } catch (err) {
      console.error('Clipboard copy error:', err);
      this.toast.error('Error al copiar', 'No se pudo copiar el texto al portapapeles');
      return false;
    }
  }

  /**
   * Copia con formato: escribe text/html (se pega en Word con títulos, negritas y listas)
   * y text/plain como respaldo.
   */
  private async writeRich(html: string, plain: string, title: string, subtitle: string): Promise<boolean> {
    try {
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([plain], { type: 'text/plain' }),
          }),
        ]);
      } else {
        const holder = document.createElement('div');
        holder.contentEditable = 'true';
        holder.innerHTML = html;
        holder.style.position = 'fixed';
        holder.style.left = '-999999px';
        holder.style.top = '-999999px';
        document.body.appendChild(holder);
        const range = document.createRange();
        range.selectNodeContents(holder);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        document.execCommand('copy');
        sel?.removeAllRanges();
        holder.remove();
      }

      this.toast.success(title, subtitle, 'fa-copy');
      return true;
    } catch (err) {
      console.error('Clipboard copy error:', err);
      return this.writeText(plain, title, subtitle);
    }
  }

  private recommendationHtml(r: Recommendation): string {
    const title = (r.title || '').trim();
    const desc = toHtml(r.description);
    return `${title ? `<h2>${escapeHtml(title)}</h2>` : ''}${desc}`;
  }

  private recommendationPlain(r: Recommendation): string {
    const title = (r.title || '').trim();
    const desc = toPlainText(r.description);
    if (title && desc) return title + '\n' + desc;
    return title || desc;
  }

  /**
   * Copia Todo: tratamiento y recomendaciones con su formato (títulos, negrita, listas).
   */
  async copyAll(disease: Disease, treatment: Treatment, recommendations: Recommendation[]): Promise<boolean> {
    const htmlParts: string[] = [];
    const plainParts: string[] = [];

    if (hasText(treatment.regimen)) {
      htmlParts.push(toHtml(treatment.regimen));
      plainParts.push(toPlainText(treatment.regimen));
    }

    (recommendations || []).forEach(r => {
      const plain = this.recommendationPlain(r);
      if (plain) {
        htmlParts.push(this.recommendationHtml(r));
        plainParts.push(plain);
      }
    });

    return this.writeRich(
      htmlParts.join(''),
      plainParts.join('\n\n'),
      '¡Texto copiado!',
      'Plan copiado con su formato; pégalo en Word o la historia clínica.'
    );
  }

  /** Copia solo el esquema de tratamiento, con formato. */
  async copyTreatment(disease: Disease, treatment: Treatment): Promise<boolean> {
    return this.writeRich(
      toHtml(treatment.regimen),
      toPlainText(treatment.regimen),
      '¡Tratamiento copiado!',
      'Prescripción copiada con su formato.'
    );
  }

  /** Copia solo las recomendaciones, con formato. */
  async copyRecommendations(disease: Disease, recommendations: Recommendation[]): Promise<boolean> {
    if (!recommendations || recommendations.length === 0) {
      this.toast.error('Sin recomendaciones', 'No hay recomendaciones registradas para copiar');
      return false;
    }

    return this.writeRich(
      recommendations.map(r => this.recommendationHtml(r)).join(''),
      recommendations.map(r => this.recommendationPlain(r)).filter(Boolean).join('\n\n'),
      '¡Recomendaciones copiadas!',
      'Recomendaciones copiadas con su formato.'
    );
  }

  /** Copia una recomendación individual, con formato. */
  async copySingleRecommendation(recommendation: Recommendation): Promise<boolean> {
    return this.writeRich(
      this.recommendationHtml(recommendation),
      this.recommendationPlain(recommendation),
      '¡Recomendación copiada!',
      'Texto copiado con su formato.'
    );
  }

  /** Copia las notas clínicas, con formato. */
  async copyClinicalNotes(notes: string): Promise<boolean> {
    return this.writeRich(
      toHtml(notes),
      toPlainText(notes),
      '¡Notas copiadas!',
      'Texto copiado con su formato.'
    );
  }
}

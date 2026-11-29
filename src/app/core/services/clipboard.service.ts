import { Injectable } from '@angular/core';
import { Disease } from '../models/disease.model';
import { Treatment } from '../models/treatment.model';
import { Recommendation } from '../models/recommendation.model';
import { ToastService } from './toast.service';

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
   * Copia Todo: Solo el texto explícito ingresado (tratamiento y recomendaciones si existen),
   * sin emojis, sin nombres de app, sin líneas decorativas ni etiquetas automáticas.
   */
  async copyAll(disease: Disease, treatment: Treatment, recommendations: Recommendation[]): Promise<boolean> {
    const parts: string[] = [];

    const regimen = (treatment.regimen || '').trim();
    if (regimen) {
      parts.push(regimen);
    }

    if (recommendations && recommendations.length > 0) {
      const recsText = recommendations
        .map(r => {
          const title = (r.title || '').trim();
          const desc = (r.description || '').trim();
          if (title && desc) return `${title}\n${desc}`;
          return title || desc;
        })
        .filter(Boolean)
        .join('\n\n');

      if (recsText) {
        parts.push(recsText);
      }
    }

    const text = parts.join('\n\n');

    return this.writeText(
      text,
      '¡Texto copiado!',
      'Plan copiado al portapapeles solo con el texto explícito.'
    );
  }

  /**
   * Copia Solo Esquema de Tratamiento:
   * Solo el texto explícito de la prescripción que escribió el usuario.
   * NO pega recomendaciones, NO agrega "Notas:", NO incluye emojis ni metadatos.
   */
  async copyTreatment(disease: Disease, treatment: Treatment): Promise<boolean> {
    const text = (treatment.regimen || '').trim();

    return this.writeText(
      text,
      '¡Tratamiento copiado!',
      'Prescripción copiada al portapapeles sin texto adicional.'
    );
  }

  /**
   * Copia Solo Recomendaciones:
   * Solo el texto explícito de las recomendaciones sin emojis ni etiquetas.
   */
  async copyRecommendations(disease: Disease, recommendations: Recommendation[]): Promise<boolean> {
    if (!recommendations || recommendations.length === 0) {
      this.toast.error('Sin recomendaciones', 'No hay recomendaciones registradas para copiar');
      return false;
    }

    const text = recommendations
      .map(r => {
        const title = (r.title || '').trim();
        const desc = (r.description || '').trim();
        if (title && desc) {
          return `${title}\n${desc}`;
        }
        return title || desc;
      })
      .filter(Boolean)
      .join('\n\n');

    return this.writeText(
      text,
      '¡Recomendaciones copiadas!',
      'Recomendaciones copiadas al portapapeles sin emojis.'
    );
  }

  /**
   * Copia una recomendación individual sin emojis.
   */
  async copySingleRecommendation(recommendation: Recommendation): Promise<boolean> {
    const title = (recommendation.title || '').trim();
    const desc = (recommendation.description || '').trim();
    const text = title && desc ? `${title}\n${desc}` : title || desc;

    return this.writeText(
      text,
      '¡Recomendación copiada!',
      'Texto copiado al portapapeles sin emojis.'
    );
  }

  /**
   * Copia solo notas clínicas (si el usuario las necesita por separado sin prefijo 'Notas:').
   */
  async copyClinicalNotes(notes: string): Promise<boolean> {
    const text = (notes || '').trim();
    return this.writeText(
      text,
      '¡Notas copiadas!',
      'Texto copiado al portapapeles.'
    );
  }
}

import { Injectable, inject, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { AuthService } from './auth.service';
import { MedicalDataService } from './medical-data.service';
import { Colleague } from './friends.service';
import { ToastService } from './toast.service';
import { Disease, DiseaseSeverity } from '../models/disease.model';
import { Treatment } from '../models/treatment.model';
import { RecommendationType } from '../models/recommendation.model';
import { getDisplayName } from '../models/user.model';

export interface SharedRecommendation {
  type: RecommendationType;
  title: string;
  description: string;
  order: number;
}

export interface SharedScheme {
  id: string;
  userId: string;
  sourceTreatmentId: string;
  authorName: string;
  authorSpecialty: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  diseaseName: string;
  diseaseCode: string;
  diseaseDescription: string;
  diseaseSeverity: DiseaseSeverity;
  treatmentName: string;
  regimen: string;
  duration: string;
  clinicalNotes: string;
  recommendations: SharedRecommendation[];
  /** Con quién se compartió (completo solo para el autor). */
  recipientIds: string[];
  importCount: number;
  createdAt: string;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class SharingService {
  private readonly supabase = inject(SupabaseService);
  private readonly auth = inject(AuthService);
  private readonly medical = inject(MedicalDataService);
  private readonly toast = inject(ToastService);

  readonly schemes = signal<SharedScheme[]>([]);
  readonly isLoading = signal(false);

  async load(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [{ data, error: schemesError }, recipients] = await Promise.all([
        this.supabase.client.from('shared_schemes').select('*').order('updated_at', { ascending: false }),
        this.supabase.client.from('shared_scheme_recipients').select('scheme_id, user_id'),
      ]);
      const error = schemesError ?? recipients.error;
      if (error) {
        this.toast.error('Error', 'No se pudo cargar la biblioteca compartida: ' + error.message);
        return;
      }
      this.schemes.set((data ?? []).map(r => ({
        id: r.id,
        userId: r.user_id,
        sourceTreatmentId: r.source_treatment_id ?? '',
        authorName: r.author_name,
        authorSpecialty: r.author_specialty ?? '',
        categoryName: r.category_name,
        categoryColor: r.category_color,
        categoryIcon: r.category_icon,
        diseaseName: r.disease_name,
        diseaseCode: r.disease_code,
        diseaseDescription: r.disease_description,
        diseaseSeverity: (r.disease_severity as DiseaseSeverity) || 'moderate',
        treatmentName: r.treatment_name,
        regimen: r.regimen,
        duration: r.duration,
        clinicalNotes: r.clinical_notes ?? '',
        recommendations: Array.isArray(r.recommendations) ? (r.recommendations as unknown as SharedRecommendation[]) : [],
        recipientIds: (recipients.data ?? []).filter(x => x.scheme_id === r.id).map(x => x.user_id),
        importCount: r.import_count,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })));
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Personas con las que el usuario ya compartió este tratamiento. */
  recipientsOf(treatmentId: string): string[] {
    const me = this.auth.currentUser()?.id;
    return this.schemes().find(s => s.userId === me && s.sourceTreatmentId === treatmentId)?.recipientIds ?? [];
  }

  async removeRecipient(schemeId: string, userId: string): Promise<void> {
    const { error } = await this.supabase.client
      .from('shared_scheme_recipients')
      .delete()
      .eq('scheme_id', schemeId)
      .eq('user_id', userId);
    if (error) this.toast.error('Error', 'No se pudo retirar el acceso: ' + error.message);
    else this.toast.info('Acceso retirado', 'Esa persona ya no ve el esquema');
    await this.load();
  }

  /** Publica (o actualiza) una copia de los esquemas solo para las personas elegidas. */
  async shareTreatments(disease: Disease, treatments: Treatment[], people: Colleague[]): Promise<boolean> {
    const user = this.auth.currentUser();
    if (!user || !treatments.length || !people.length) return false;

    const category = this.medical.categories().find(c => c.id === disease.categoryId);
    const recs = this.medical.recommendations();
    const rows = treatments.map(treatment => ({
      author_name: getDisplayName(user),
      author_specialty: user.specialty ?? null,
      source_treatment_id: treatment.id,
      category_name: category?.name ?? 'General',
      category_color: category?.color ?? '#0d9488',
      category_icon: category?.icon ?? 'fa-folder',
      disease_name: disease.name,
      disease_code: disease.code,
      disease_description: disease.description,
      disease_severity: disease.severity,
      treatment_name: treatment.name,
      regimen: treatment.regimen,
      duration: treatment.duration,
      clinical_notes: treatment.clinicalNotes ?? null,
      recommendations: recs
        .filter(r => r.treatmentId === treatment.id)
        .sort((a, b) => a.order - b.order)
        .map((r, i) => ({ type: r.type, title: r.title, description: r.description, order: i + 1 })),
    }));

    // Copia y destinatarios se guardan juntos: nunca queda publicada sin destinatario
    const { error } = await this.supabase.client.rpc('share_schemes', {
      schemes: rows,
      recipient_ids: people.map(p => p.id),
    });
    if (error) {
      this.toast.error('No se pudo compartir', error.message);
      return false;
    }
    this.toast.success(
      rows.length === 1 ? 'Esquema compartido' : `${rows.length} esquemas compartidos`,
      `"${disease.name}" ya está disponible para ${people.map(p => p.displayName).join(', ')}`
    );
    await this.load();
    return true;
  }

  async unshare(id: string): Promise<void> {
    const { error } = await this.supabase.client.from('shared_schemes').delete().eq('id', id);
    if (error) {
      this.toast.error('Error', 'No se pudo retirar el esquema: ' + error.message);
      return;
    }
    this.schemes.update(list => list.filter(s => s.id !== id));
    this.toast.info('Esquema retirado', 'Ya no está visible para nadie más');
  }

  /** Copia un esquema compartido a la cuenta del usuario actual. */
  async importScheme(s: SharedScheme): Promise<boolean> {
    const user = this.auth.currentUser();
    if (!user) return false;
    const client = this.supabase.client;
    const stamp = Date.now();

    try {
      // 1) Especialidad: reutiliza la del mismo nombre o la crea
      let categoryId = this.medical.categories().find(
        c => c.name.trim().toLowerCase() === s.categoryName.trim().toLowerCase()
      )?.id;
      if (!categoryId) {
        categoryId = `cat-${stamp}`;
        const { error } = await client.from('categories').insert({
          id: categoryId,
          user_id: user.id,
          name: s.categoryName,
          description: '',
          color: s.categoryColor,
          icon: s.categoryIcon,
        });
        if (error) throw new Error(error.message);
      }

      // 2) Patología: reutiliza una con el mismo código y nombre
      let diseaseId = this.medical.diseases().find(
        d => d.code.trim().toLowerCase() === s.diseaseCode.trim().toLowerCase() &&
             d.name.trim().toLowerCase() === s.diseaseName.trim().toLowerCase()
      )?.id;
      if (!diseaseId) {
        diseaseId = `dis-${stamp}`;
        const { error } = await client.from('diseases').insert({
          id: diseaseId,
          user_id: user.id,
          category_id: categoryId,
          name: s.diseaseName,
          code: s.diseaseCode,
          description: s.diseaseDescription,
          severity: s.diseaseSeverity,
        });
        if (error) throw new Error(error.message);
      }

      // 3) Tratamiento (evita nombres repetidos en la misma patología)
      const sameName = this.medical.treatments().some(
        t => t.diseaseId === diseaseId && t.name.trim().toLowerCase() === s.treatmentName.trim().toLowerCase()
      );
      const treatmentId = `treat-${stamp}`;
      const { error: tErr } = await client.from('treatments').insert({
        id: treatmentId,
        user_id: user.id,
        disease_id: diseaseId,
        name: sameName ? `${s.treatmentName} (importado)` : s.treatmentName,
        regimen: s.regimen,
        duration: s.duration,
        clinical_notes: s.clinicalNotes || null,
      });
      if (tErr) throw new Error(tErr.message);

      // 4) Recomendaciones
      if (s.recommendations.length) {
        const { error: rErr } = await client.from('recommendations').insert(
          s.recommendations.map((r, i) => ({
            id: `rec-${stamp}-${i}`,
            user_id: user.id,
            treatment_id: treatmentId,
            type: r.type,
            title: r.title,
            description: r.description,
            order: r.order ?? i + 1,
          }))
        );
        if (rErr) throw new Error(rErr.message);
      }

      await client.rpc('increment_scheme_imports', { scheme_id: s.id });
      await this.medical.loadMedicalData();
      this.medical.selectDisease(diseaseId);
      this.medical.selectTreatment(treatmentId);
      this.toast.success('Esquema importado', `"${s.diseaseName}" se agregó a tu biblioteca`);
      this.load();
      return true;
    } catch (err: unknown) {
      this.toast.error('Error al importar', err instanceof Error ? err.message : 'Error desconocido');
      return false;
    }
  }
}

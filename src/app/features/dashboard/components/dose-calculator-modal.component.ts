import { Component, inject, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../../core/services/toast.service';
import { DoseResult, calculateDose, round } from '../../../core/utils/clinical-calc';

interface Preset {
  name: string;
  mgPerKg: number;
  perDay: boolean;
  timesPerDay: number;
  maxSingleMg?: number;
  maxDailyMg?: number;
  mgPerMl?: number;
  note: string;
}

@Component({
  selector: 'app-dose-calculator-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm flex p-3 sm:p-4" (click)="onOverlay($event)">
      <div class="m-auto bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92dvh]" (click)="$event.stopPropagation()">
        <div class="px-5 py-4 bg-gradient-to-r from-sky-600 to-indigo-600 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center shrink-0"><i class="fa-solid fa-syringe text-white text-sm"></i></div>
            <div class="min-w-0">
              <h2 class="text-white font-bold text-base">Calculadora de dosis</h2>
              <p class="text-sky-100 text-xs truncate">Dosis por peso, volumen y máximos de seguridad</p>
            </div>
          </div>
          <button type="button" (click)="closed.emit()" class="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 shrink-0 cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
        </div>

        <div class="overflow-y-auto p-5 space-y-4">
          <!-- Referencias rápidas -->
          <div>
            <p class="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Referencias rápidas (orientativas)</p>
            <div class="flex flex-wrap gap-1.5">
              @for (p of presets; track p.name) {
                <button type="button" (click)="applyPreset(p)" class="px-2.5 py-1 text-xs font-semibold rounded-full bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 cursor-pointer">{{ p.name }}</button>
              }
            </div>
            @if (presetNote) {
              <p class="text-[11px] text-slate-500 mt-1.5">{{ presetNote }}</p>
            }
          </div>

          <div class="grid grid-cols-2 gap-3">
            <label class="block">
              <span class="lbl">Peso del paciente (kg)</span>
              <input type="number" min="0" step="0.1" [(ngModel)]="weightKg" name="weight" class="inp" placeholder="ej. 18" inputmode="decimal" />
            </label>
            <label class="block">
              <span class="lbl">Dosis (mg/kg)</span>
              <input type="number" min="0" step="0.1" [(ngModel)]="mgPerKg" name="mgkg" class="inp" placeholder="ej. 15" inputmode="decimal" />
            </label>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <button type="button" (click)="perDay = false" [class]="!perDay ? 'seg on' : 'seg'">Por toma</button>
            <button type="button" (click)="perDay = true" [class]="perDay ? 'seg on' : 'seg'">Por día (dividida)</button>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <label class="block">
              <span class="lbl">Tomas por día</span>
              <input type="number" min="1" max="24" step="1" [(ngModel)]="timesPerDay" name="times" class="inp" inputmode="numeric" />
            </label>
            <label class="block">
              <span class="lbl">Concentración (mg/mL) <em class="font-normal text-slate-400">opcional</em></span>
              <input type="number" min="0" step="0.1" [(ngModel)]="mgPerMl" name="conc" class="inp" placeholder="ej. 32 (160 mg/5 mL)" inputmode="decimal" />
            </label>
            <label class="block">
              <span class="lbl">Máx. por toma (mg) <em class="font-normal text-slate-400">opcional</em></span>
              <input type="number" min="0" [(ngModel)]="maxSingleMg" name="maxs" class="inp" inputmode="decimal" />
            </label>
            <label class="block">
              <span class="lbl">Máx. diario (mg) <em class="font-normal text-slate-400">opcional</em></span>
              <input type="number" min="0" [(ngModel)]="maxDailyMg" name="maxd" class="inp" inputmode="decimal" />
            </label>
          </div>

          <!-- Resultado -->
          @if (result(); as r) {
            <div class="rounded-2xl border border-sky-200 bg-sky-50/60 p-4 space-y-2">
              <div class="grid grid-cols-2 gap-3 text-center">
                <div class="bg-white rounded-xl p-3 border border-sky-100">
                  <p class="text-[10px] uppercase font-bold text-slate-500">Por toma</p>
                  <p class="text-xl font-extrabold text-sky-700">{{ fmt(r.perDoseMg) }} mg</p>
                  @if (r.perDoseMl !== null) {
                    <p class="text-xs font-semibold text-slate-600">≈ {{ fmt(r.perDoseMl) }} mL</p>
                  }
                </div>
                <div class="bg-white rounded-xl p-3 border border-sky-100">
                  <p class="text-[10px] uppercase font-bold text-slate-500">Total al día</p>
                  <p class="text-xl font-extrabold text-indigo-700">{{ fmt(r.dailyMg) }} mg</p>
                  <p class="text-xs font-semibold text-slate-600">cada {{ fmt(r.everyHours) }} h</p>
                </div>
              </div>
              @for (w of r.warnings; track w) {
                <p class="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"><i class="fa-solid fa-triangle-exclamation mr-1"></i>{{ w }}</p>
              }
              <button type="button" (click)="copy(r)" class="w-full px-3 py-2 text-xs font-semibold text-sky-800 bg-white border border-sky-200 rounded-lg hover:bg-sky-100 cursor-pointer">
                <i class="fa-regular fa-copy mr-1"></i>Copiar resultado
              </button>
            </div>
          } @else {
            <p class="text-xs text-slate-400 text-center py-2">Ingresa peso, dosis y número de tomas para ver el resultado.</p>
          }

          <p class="text-[11px] text-slate-400 leading-relaxed">
            Herramienta de apoyo al cálculo. Verifica siempre la dosis con la ficha técnica y las guías vigentes antes de prescribir.
          </p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .lbl { display: block; font-size: 0.75rem; font-weight: 600; color: #334155; margin-bottom: 0.25rem; }
    .inp { width: 100%; padding: 0.55rem 0.75rem; font-size: 0.875rem; border: 1px solid #cbd5e1; border-radius: 0.5rem; outline: none; }
    .inp:focus { border-color: #0ea5e9; box-shadow: 0 0 0 2px rgba(14,165,233,.25); }
    .seg { padding: 0.5rem; font-size: 0.75rem; font-weight: 600; border: 1px solid #e2e8f0; border-radius: 0.5rem; color: #475569; cursor: pointer; }
    .seg.on { background: #e0f2fe; border-color: #38bdf8; color: #0369a1; }
  `],
})
export class DoseCalculatorModalComponent {
  readonly closed = output<void>();
  private readonly toast = inject(ToastService);

  weightKg: number | null = null;
  mgPerKg: number | null = null;
  perDay = false;
  timesPerDay: number | null = 3;
  mgPerMl: number | null = null;
  maxSingleMg: number | null = null;
  maxDailyMg: number | null = null;
  presetNote = '';

  readonly presets: Preset[] = [
    { name: 'Paracetamol', mgPerKg: 15, perDay: false, timesPerDay: 4, maxSingleMg: 1000, maxDailyMg: 4000, mgPerMl: 32, note: 'Pediátrico: 10-15 mg/kg/toma cada 4-6 h; máx. 75 mg/kg/día (4 g/día). Suspensión 160 mg/5 mL = 32 mg/mL.' },
    { name: 'Ibuprofeno', mgPerKg: 10, perDay: false, timesPerDay: 3, maxSingleMg: 400, maxDailyMg: 1200, mgPerMl: 20, note: 'Pediátrico: 5-10 mg/kg/toma cada 6-8 h; máx. 40 mg/kg/día. Suspensión 100 mg/5 mL = 20 mg/mL.' },
    { name: 'Amoxicilina', mgPerKg: 50, perDay: true, timesPerDay: 3, maxDailyMg: 3000, mgPerMl: 50, note: 'Pediátrico: 25-50 mg/kg/día dividida cada 8-12 h (hasta 90 mg/kg/día según indicación). Suspensión 250 mg/5 mL = 50 mg/mL.' },
  ];

  applyPreset(p: Preset): void {
    this.mgPerKg = p.mgPerKg;
    this.perDay = p.perDay;
    this.timesPerDay = p.timesPerDay;
    this.maxSingleMg = p.maxSingleMg ?? null;
    this.maxDailyMg = p.maxDailyMg ?? null;
    this.mgPerMl = p.mgPerMl ?? null;
    this.presetNote = p.note + ' Ajusta según indicación y presentación disponible.';
  }

  result(): DoseResult | null {
    return calculateDose({
      weightKg: this.weightKg ?? 0,
      mgPerKg: this.mgPerKg ?? 0,
      timesPerDay: this.timesPerDay ?? 0,
      perDay: this.perDay,
      mgPerMl: this.mgPerMl ?? undefined,
      maxSingleMg: this.maxSingleMg ?? undefined,
      maxDailyMg: this.maxDailyMg ?? undefined,
    });
  }

  fmt(n: number): string {
    return String(round(n, 1));
  }

  async copy(r: DoseResult): Promise<void> {
    const text =
      `Dosis por toma: ${this.fmt(r.perDoseMg)} mg` +
      (r.perDoseMl !== null ? ` (≈ ${this.fmt(r.perDoseMl)} mL)` : '') +
      `, cada ${this.fmt(r.everyHours)} h. Total diario: ${this.fmt(r.dailyMg)} mg.`;
    try {
      await navigator.clipboard.writeText(text);
      this.toast.success('Copiado', 'Resultado copiado al portapapeles');
    } catch {
      this.toast.error('Error', 'No se pudo copiar');
    }
  }

  onOverlay(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.closed.emit();
  }
}

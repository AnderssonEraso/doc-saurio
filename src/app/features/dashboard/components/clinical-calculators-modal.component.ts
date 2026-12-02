import { Component, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  Sex, bmi, bsa, ckdStage, cha2ds2vasc, cockcroftGault, egfrCkdEpi2021,
  glasgowCategory, hollidaySegar, pregnancy, round,
} from '../../../core/utils/clinical-calc';

type Tab = 'bmi' | 'bsa' | 'renal' | 'fluids' | 'glasgow' | 'cha' | 'preg';

@Component({
  selector: 'app-clinical-calculators-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm flex p-3 sm:p-4" (click)="onOverlay($event)">
      <div class="m-auto bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92dvh]" (click)="$event.stopPropagation()">
        <div class="px-5 py-4 bg-gradient-to-r from-teal-600 to-emerald-600 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center shrink-0"><i class="fa-solid fa-calculator text-white text-sm"></i></div>
            <div class="min-w-0">
              <h2 class="text-white font-bold text-base">Calculadoras clínicas</h2>
              <p class="text-teal-100 text-xs truncate">Índices y escalas de uso frecuente</p>
            </div>
          </div>
          <button type="button" (click)="closed.emit()" class="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 shrink-0 cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
        </div>

        <!-- Pestañas -->
        <div class="flex gap-1.5 overflow-x-auto no-scrollbar px-4 py-2.5 border-b border-slate-100 shrink-0">
          @for (t of tabs; track t.id) {
            <button type="button" (click)="tab = t.id" [class]="tab === t.id ? 'tab on' : 'tab'">
              <i class="fa-solid mr-1" [ngClass]="t.icon"></i>{{ t.label }}
            </button>
          }
        </div>

        <div class="overflow-y-auto p-5 space-y-4">
          @switch (tab) {
            @case ('bmi') {
              <div class="grid grid-cols-2 gap-3">
                <label><span class="lbl">Peso (kg)</span><input type="number" min="0" step="0.1" [(ngModel)]="weight" class="inp" inputmode="decimal" /></label>
                <label><span class="lbl">Talla (cm)</span><input type="number" min="0" step="0.1" [(ngModel)]="height" class="inp" inputmode="decimal" /></label>
              </div>
              @if (bmiRes(); as r) {
                <div class="res"><b>{{ fmt(r.value) }} kg/m²</b><span>{{ r.category }}</span></div>
              }
            }
            @case ('bsa') {
              <div class="grid grid-cols-2 gap-3">
                <label><span class="lbl">Peso (kg)</span><input type="number" min="0" step="0.1" [(ngModel)]="weight" class="inp" inputmode="decimal" /></label>
                <label><span class="lbl">Talla (cm)</span><input type="number" min="0" step="0.1" [(ngModel)]="height" class="inp" inputmode="decimal" /></label>
              </div>
              @if (bsaRes(); as r) {
                <div class="res"><b>{{ fmt(r, 2) }} m²</b><span>Superficie corporal (Mosteller)</span></div>
              }
            }
            @case ('renal') {
              <div class="grid grid-cols-2 gap-3">
                <label><span class="lbl">Creatinina (mg/dL)</span><input type="number" min="0" step="0.01" [(ngModel)]="scr" class="inp" inputmode="decimal" /></label>
                <label><span class="lbl">Edad (años)</span><input type="number" min="0" [(ngModel)]="age" class="inp" inputmode="numeric" /></label>
                <label><span class="lbl">Sexo</span>
                  <select [(ngModel)]="sex" class="inp bg-white"><option value="male">Masculino</option><option value="female">Femenino</option></select>
                </label>
                <label><span class="lbl">Peso (kg) <em class="font-normal text-slate-400">para Cockcroft-Gault</em></span><input type="number" min="0" step="0.1" [(ngModel)]="weight" class="inp" inputmode="decimal" /></label>
              </div>
              @if (egfr(); as r) {
                <div class="res"><b>{{ fmt(r, 0) }} mL/min/1.73 m²</b><span>CKD-EPI 2021 · {{ stage(r) }}</span></div>
              }
              @if (cg(); as r) {
                <div class="res"><b>{{ fmt(r, 0) }} mL/min</b><span>Cockcroft-Gault (aclaramiento de creatinina)</span></div>
              }
            }
            @case ('fluids') {
              <label class="block"><span class="lbl">Peso (kg)</span><input type="number" min="0" step="0.1" [(ngModel)]="weight" class="inp" inputmode="decimal" /></label>
              @if (fluids(); as r) {
                <div class="res"><b>{{ fmt(r.mlPerDay, 0) }} mL/día</b><span>≈ {{ fmt(r.mlPerHour, 0) }} mL/h · Holliday-Segar (mantenimiento)</span></div>
              }
            }
            @case ('glasgow') {
              <div class="space-y-3">
                <label class="block"><span class="lbl">Apertura ocular</span>
                  <select [(ngModel)]="gcsE" class="inp bg-white">
                    <option [ngValue]="4">4 · Espontánea</option><option [ngValue]="3">3 · Al hablarle</option><option [ngValue]="2">2 · Al dolor</option><option [ngValue]="1">1 · Ninguna</option>
                  </select></label>
                <label class="block"><span class="lbl">Respuesta verbal</span>
                  <select [(ngModel)]="gcsV" class="inp bg-white">
                    <option [ngValue]="5">5 · Orientado</option><option [ngValue]="4">4 · Confuso</option><option [ngValue]="3">3 · Palabras inapropiadas</option><option [ngValue]="2">2 · Sonidos incomprensibles</option><option [ngValue]="1">1 · Ninguna</option>
                  </select></label>
                <label class="block"><span class="lbl">Respuesta motora</span>
                  <select [(ngModel)]="gcsM" class="inp bg-white">
                    <option [ngValue]="6">6 · Obedece órdenes</option><option [ngValue]="5">5 · Localiza el dolor</option><option [ngValue]="4">4 · Retira al dolor</option><option [ngValue]="3">3 · Flexión anormal</option><option [ngValue]="2">2 · Extensión anormal</option><option [ngValue]="1">1 · Ninguna</option>
                  </select></label>
              </div>
              <div class="res"><b>{{ gcsE + gcsV + gcsM }} / 15</b><span>{{ gcsText() }}</span></div>
            }
            @case ('cha') {
              <div class="space-y-2">
                <label class="chk"><input type="checkbox" [(ngModel)]="chaF.chf" /> Insuficiencia cardíaca / disfunción VI (+1)</label>
                <label class="chk"><input type="checkbox" [(ngModel)]="chaF.hypertension" /> Hipertensión (+1)</label>
                <label class="chk"><input type="checkbox" [(ngModel)]="chaF.diabetes" /> Diabetes mellitus (+1)</label>
                <label class="chk"><input type="checkbox" [(ngModel)]="chaF.strokeTia" /> ACV / AIT / tromboembolia previa (+2)</label>
                <label class="chk"><input type="checkbox" [(ngModel)]="chaF.vascular" /> Enfermedad vascular (IAM, EAP, placa aórtica) (+1)</label>
                <label class="chk"><input type="checkbox" [(ngModel)]="chaF.female" /> Sexo femenino (+1)</label>
                <label class="block pt-1"><span class="lbl">Edad (años): 65-74 (+1) · ≥ 75 (+2)</span><input type="number" min="0" [(ngModel)]="chaF.age" class="inp" inputmode="numeric" /></label>
              </div>
              @if (cha(); as r) {
                <div class="res"><b>{{ r.score }} puntos</b><span>CHA₂DS₂-VASc · {{ r.advice }}</span></div>
              }
            }
            @case ('preg') {
              <label class="block"><span class="lbl">Fecha de última menstruación (FUM)</span><input type="date" [(ngModel)]="lmp" class="inp" /></label>
              @if (preg(); as r) {
                <div class="res"><b>{{ r.weeks }} semanas + {{ r.days }} días</b><span>Edad gestacional por FUM</span></div>
                <div class="res"><b>{{ r.edd | date: 'dd/MM/yyyy' }}</b><span>Fecha probable de parto (regla de Naegele)</span></div>
              } @else if (lmp) {
                <p class="text-xs text-amber-700">La fecha no puede ser futura.</p>
              }
            }
          }

          <p class="text-[11px] text-slate-400 leading-relaxed">
            Herramienta de apoyo. Interpreta los resultados dentro del contexto clínico del paciente y las guías vigentes.
          </p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .lbl { display: block; font-size: 0.75rem; font-weight: 600; color: #334155; margin-bottom: 0.25rem; }
    .inp { width: 100%; padding: 0.55rem 0.75rem; font-size: 0.875rem; border: 1px solid #cbd5e1; border-radius: 0.5rem; outline: none; }
    .inp:focus { border-color: #14b8a6; box-shadow: 0 0 0 2px rgba(20,184,166,.25); }
    .tab { flex: 0 0 auto; padding: 0.4rem 0.75rem; font-size: 0.75rem; font-weight: 600; border-radius: 9999px; background: #f1f5f9; color: #475569; cursor: pointer; white-space: nowrap; }
    .tab.on { background: #0f766e; color: #fff; }
    .res { display: flex; flex-direction: column; gap: 0.125rem; padding: 0.75rem 1rem; background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 0.75rem; }
    .res b { font-size: 1.25rem; font-weight: 800; color: #0f766e; }
    .res span { font-size: 0.75rem; color: #475569; }
    .chk { display: flex; align-items: center; gap: 0.5rem; font-size: 0.8rem; color: #334155; padding: 0.4rem 0.6rem; border: 1px solid #e2e8f0; border-radius: 0.5rem; cursor: pointer; }
    .chk input { width: 1rem; height: 1rem; accent-color: #0d9488; }
  `],
})
export class ClinicalCalculatorsModalComponent {
  readonly closed = output<void>();

  readonly tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'bmi', label: 'IMC', icon: 'fa-weight-scale' },
    { id: 'bsa', label: 'Sup. corporal', icon: 'fa-child-reaching' },
    { id: 'renal', label: 'Función renal', icon: 'fa-droplet' },
    { id: 'fluids', label: 'Líquidos', icon: 'fa-bottle-droplet' },
    { id: 'glasgow', label: 'Glasgow', icon: 'fa-brain' },
    { id: 'cha', label: 'CHA₂DS₂-VASc', icon: 'fa-heart-pulse' },
    { id: 'preg', label: 'Embarazo', icon: 'fa-baby' },
  ];
  tab: Tab = 'bmi';

  weight: number | null = null;
  height: number | null = null;
  scr: number | null = null;
  age: number | null = null;
  sex: Sex = 'male';

  gcsE = 4;
  gcsV = 5;
  gcsM = 6;

  chaF = { chf: false, hypertension: false, diabetes: false, strokeTia: false, vascular: false, female: false, age: 0 as number };

  lmp = '';

  fmt = (n: number, d = 1): string => String(round(n, d));
  stage = ckdStage;

  bmiRes() { return bmi(this.weight ?? 0, this.height ?? 0); }
  bsaRes() { return bsa(this.weight ?? 0, this.height ?? 0); }
  egfr() { return egfrCkdEpi2021(this.scr ?? 0, this.age ?? 0, this.sex); }
  cg() { return cockcroftGault(this.scr ?? 0, this.age ?? 0, this.weight ?? 0, this.sex); }
  fluids() { return hollidaySegar(this.weight ?? 0); }
  gcsText(): string { return glasgowCategory(this.gcsE + this.gcsV + this.gcsM); }
  cha() { return cha2ds2vasc({ ...this.chaF, age: this.chaF.age || 0 }); }
  preg() { return this.lmp ? pregnancy(new Date(this.lmp + 'T00:00:00')) : null; }

  onOverlay(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.closed.emit();
  }
}

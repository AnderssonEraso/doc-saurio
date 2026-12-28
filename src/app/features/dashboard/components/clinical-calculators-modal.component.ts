import { Component, OnInit, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  Sex, bmi, cha2ds2vasc, cockcroftGault, egfrCkdEpi2021,
  glasgowCategory, hollidaySegar, pregnancy, round, BURN_REGIONS, BurnMode, burnTbsa, parkland,
} from '../../../core/utils/clinical-calc';
import {
  Answers, APPENDICITIS_SCALES, MEOWS, SCALES, ScaleDef, ScaleItem, defaultOf, gaDaysFromCrl, itemScore,
  pregnancyByUltrasound, redatingThresholdDays, scaleById, scaleScore,
} from '../../../core/utils/clinical-scales';
import {
  ATALAH_PLOT, AtalahResult, atalah, atalahAreas, atalahCuts, atalahLabelY, atalahX, atalahY, expectedGain,
} from '../../../core/utils/clinical-atalah';
import {
  RenalCourse, RenalResult, UrineOutput, classifyAki, classifyKidney, fena, fenaPattern,
} from '../../../core/utils/clinical-renal';

type Tab = string;

@Component({
  selector: 'app-clinical-calculators-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm flex p-3 sm:p-4">
      <div class="m-auto bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92dvh]">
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
            @case ('renal') {
              <div class="grid grid-cols-2 gap-3">
                <label><span class="lbl">Creatinina (mg/dL)</span><input type="number" min="0" step="0.01" [(ngModel)]="scr" class="inp" inputmode="decimal" /></label>
                <label><span class="lbl">Edad (años)</span><input type="number" min="0" [(ngModel)]="age" class="inp" inputmode="numeric" /></label>
                <label><span class="lbl">Sexo</span>
                  <select [(ngModel)]="sex" class="inp bg-white"><option value="male">Masculino</option><option value="female">Femenino</option></select>
                </label>
                <label><span class="lbl">Peso (kg) <em class="font-normal text-slate-400">para Cockcroft-Gault</em></span><input type="number" min="0" step="0.1" [(ngModel)]="weight" class="inp" inputmode="decimal" /></label>
              </div>
              <label class="block"><span class="lbl">¿Desde cuándo está alterada?</span>
                <select [(ngModel)]="renalCourse" class="inp bg-white">
                  <option value="unknown">No se sabe / primer valor</option>
                  <option value="acute">7 días o menos (sospecha de lesión aguda)</option>
                  <option value="subacute">Más de 7 días y menos de 3 meses</option>
                  <option value="chronic">Más de 3 meses</option>
                </select></label>

              @if (renalCourse === 'acute') {
                <div class="grid grid-cols-2 gap-3">
                  <label><span class="lbl">Creatinina basal (mg/dL)</span><input type="number" min="0" step="0.01" [(ngModel)]="scrBase" class="inp" inputmode="decimal" /></label>
                  <label><span class="lbl">El aumento ocurrió en</span>
                    <select [(ngModel)]="aki48h" class="inp bg-white"><option [ngValue]="true">48 h o menos</option><option [ngValue]="false">Más de 48 h (hasta 7 días)</option></select></label>
                </div>
                <label class="block"><span class="lbl">Diuresis</span>
                  <select [(ngModel)]="urine" class="inp bg-white">
                    <option value="normal">Normal o no medida</option>
                    <option value="u1">&lt; 0,5 mL/kg/h durante 6 a 12 h</option>
                    <option value="u2">&lt; 0,5 mL/kg/h durante 12 h o más</option>
                    <option value="u3">&lt; 0,3 mL/kg/h durante 24 h o más, o anuria de 12 h</option>
                  </select></label>
                <label class="chk"><input type="checkbox" [(ngModel)]="akiDialysis" /> Requiere diálisis por este episodio</label>
                <p class="text-xs font-semibold text-slate-600">Causa probable con FENa (opcional)</p>
                <div class="grid grid-cols-3 gap-3">
                  <label><span class="lbl">Na en orina (mEq/L)</span><input type="number" min="0" step="1" [(ngModel)]="naU" class="inp" inputmode="decimal" /></label>
                  <label><span class="lbl">Na en suero (mEq/L)</span><input type="number" min="0" step="1" [(ngModel)]="naP" class="inp" inputmode="decimal" /></label>
                  <label><span class="lbl">Creatinina en orina (mg/dL)</span><input type="number" min="0" step="0.1" [(ngModel)]="crU" class="inp" inputmode="decimal" /></label>
                </div>
              } @else {
                <label class="block"><span class="lbl">Albúmina/creatinina en orina (mg/g) <em class="font-normal text-slate-400">opcional, define el riesgo</em></span><input type="number" min="0" step="1" [(ngModel)]="acr" class="inp" inputmode="decimal" /></label>
                <label class="chk"><input type="checkbox" [(ngModel)]="renalDamage" /> Otro daño renal (sedimento, imagen, biopsia, trasplante)</label>
                <label class="chk"><input type="checkbox" [(ngModel)]="renalDm" /> Diabetes mellitus tipo 2</label>
              }

              @if (minorAge()) {
                <p class="text-xs text-amber-700">CKD-EPI, Cockcroft-Gault y esta clasificación por TFG son para mayores de 18 años. En menores usa Schwartz (con la talla).</p>
              } @else {
                @if (egfr(); as r) {
                  <div class="res"><b>{{ fmt(r, 0) }} mL/min/1.73 m²</b><span>TFG estimada · CKD-EPI 2021{{ renalCourse === 'acute' ? ' · no fiable en lesión aguda' : '' }}</span></div>
                }
              }
              @if (renal(); as r) {
                <div class="res" [ngClass]="'lv-' + r.level">
                  <strong class="t">{{ r.title }}</strong>
                  <span>{{ r.detail }}</span>
                </div>
                <div class="mgmt">
                  <p class="font-bold text-slate-700 text-xs mb-1.5"><i class="fa-solid fa-circle-info mr-1.5"></i>Datos relevantes</p>
                  <ul>@for (x of r.facts; track x) { <li>{{ x }}</li> }</ul>
                </div>
              } @else if (renalCourse === 'acute') {
                <p class="text-xs text-slate-500">Ingresa la creatinina actual y la basal, o la diuresis, para clasificar.</p>
              }
              @if (fenaRes(); as r) {
                <div class="res"><b>FENa {{ fmt(r, 2) }} %</b><span>{{ fenaText(r) }} Poco fiable con diuréticos, enfermedad renal crónica o contraste.</span></div>
              }
              @if (renal(); as r) {
                <div class="mgmt">
                  <p class="font-bold text-slate-700 text-xs mb-1.5"><i class="fa-solid fa-stethoscope mr-1.5"></i>Conducta sugerida</p>
                  <ul>@for (x of r.management; track x) { <li>{{ x }}</li> }</ul>
                </div>
              }
              @if (!minorAge() && cg(); as r) {
                <div class="res"><b>{{ fmt(r, 0) }} mL/min</b><span>Cockcroft-Gault (aclaramiento de creatinina): {{ renalCourse === 'acute' ? 'no fiable en lesión aguda, no ajustes dosis solo con este valor' : 'útil para ajustar dosis de medicamentos' }}</span></div>
              }
              <p class="text-[11px] text-slate-400 leading-relaxed">Fuentes: KDIGO 2024 (enfermedad renal crónica) y KDIGO 2012 (lesión renal aguda).</p>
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
              <div class="flex flex-wrap gap-1.5">
                <button type="button" (click)="pregMode = 'fum'" [class]="pregMode === 'fum' ? 'tab on' : 'tab'">Por FUM</button>
                <button type="button" (click)="pregMode = 'eco'" [class]="pregMode === 'eco' ? 'tab on' : 'tab'">Por ecografía</button>
                <button type="button" (click)="openAtalah()" [class]="pregMode === 'atalah' ? 'tab on' : 'tab'">Atalah (IMC)</button>
                <button type="button" (click)="pregMode = 'meows'" [class]="pregMode === 'meows' ? 'tab on' : 'tab'">Alerta temprana (MEOWS)</button>
              </div>

              @if (pregMode === 'meows') {
                <ng-container [ngTemplateOutlet]="scaleTpl" />
              } @else if (pregMode === 'atalah') {
                <div>
                  <p class="text-sm font-bold text-slate-800">Escala de Atalah</p>
                  <p class="text-xs text-slate-500">Estado nutricional según el IMC para la edad gestacional</p>
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <label><span class="lbl">Peso actual (kg)</span><input type="number" min="0" step="0.1" [(ngModel)]="weight" class="inp" inputmode="decimal" /></label>
                  <label><span class="lbl">Talla (cm)</span><input type="number" min="0" step="0.1" [(ngModel)]="height" class="inp" inputmode="decimal" /></label>
                  <label><span class="lbl">Semanas de gestación (6 a 42)</span><input type="number" min="0" max="42" step="1" [(ngModel)]="atalahWeek" class="inp" inputmode="decimal" /></label>
                  <label><span class="lbl">Peso antes del embarazo (kg) <em class="font-normal text-slate-400">opcional</em></span><input type="number" min="0" step="0.1" [(ngModel)]="preWeight" class="inp" inputmode="decimal" /></label>
                </div>
                @if (atalahWeek !== null && !atalahWeekOk()) {
                  <p class="text-xs text-amber-700">La escala solo es válida entre las semanas 6 y 42.</p>
                }
                @if (atalahRes(); as r) {
                  <div class="res" [style.background-color]="r.color + '26'" [style.border-color]="r.color">
                    <b class="ink">{{ fmt(r.bmi) }} kg/m²</b>
                    <strong class="t"><i class="inline-block w-3 h-3 rounded-full mr-1.5 align-middle border border-slate-500" [style.background-color]="r.color"></i>{{ r.label }}</strong>
                    <span>Semana {{ r.week }} · IMC adecuado: {{ fmt(r.normalRange[0]) }} a {{ fmt(r.normalRange[1]) }}</span>
                  </div>
                }

                <svg viewBox="0 -12 400 332" class="w-full select-none" role="img" [attr.aria-label]="atalahAria()">
                  @for (a of atalahAreas; track a.id) { <polygon [attr.points]="a.points" [attr.fill]="a.color" /> }
                  @for (y of atalahBmiTicks; track y) {
                    <line [attr.x1]="plot.left" [attr.x2]="plot.right" [attr.y1]="aY(y)" [attr.y2]="aY(y)" stroke="#fff" stroke-opacity=".75" stroke-width="1" />
                    <text [attr.x]="plot.left - 6" [attr.y]="aY(y) + 4" text-anchor="end" font-size="11" fill="#334155">{{ y }}</text>
                  }
                  @for (x of atalahWeekTicks; track x) {
                    <line [attr.x1]="aX(x)" [attr.x2]="aX(x)" [attr.y1]="plot.top" [attr.y2]="plot.bottom" stroke="#fff" stroke-opacity=".75" stroke-width="1" />
                    <text [attr.x]="aX(x)" [attr.y]="plot.bottom + 15" text-anchor="middle" font-size="11" fill="#334155">{{ x }}</text>
                  }
                  @for (a of atalahAreas; track a.id) {
                    <text [attr.x]="aX(atalahLabelWeek())" [attr.y]="labelY(a.id, atalahLabelWeek())" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a" [attr.stroke]="a.color" stroke-width="4" paint-order="stroke">{{ a.label }}</text>
                  }
                  <text [attr.x]="aX(24)" y="313" text-anchor="middle" font-size="12" font-weight="600" fill="#334155">Semanas de gestación</text>
                  <text x="2" y="-1" font-size="11" font-weight="600" fill="#334155">IMC</text>
                  @if (atalahRes(); as r) {
                    <g class="atalah-point">
                      <line [attr.x1]="aX(r.week)" [attr.x2]="aX(r.week)" [attr.y1]="aY(r.bmi)" [attr.y2]="plot.bottom" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="4 3" />
                      <line [attr.x1]="plot.left" [attr.x2]="aX(r.week)" [attr.y1]="aY(r.bmi)" [attr.y2]="aY(r.bmi)" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="4 3" />
                      <circle [attr.cx]="aX(r.week)" [attr.cy]="aY(r.bmi)" r="7" fill="#0f172a" stroke="#fff" stroke-width="2.5" />
                      <g [attr.transform]="atalahTag(r)">
                        <rect x="0" y="0" width="112" height="20" rx="5" fill="#0f172a" />
                        <text x="56" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">IMC {{ fmt(r.bmi) }} · sem {{ r.week }}</text>
                      </g>
                    </g>
                  }
                </svg>
                @if (atalahRes(); as r) {
                  @if (r.bmi < plot.minBmi || r.bmi > plot.maxBmi) {
                    <p class="text-xs text-amber-700">El IMC está fuera del rango del gráfico (15 a 40): el punto se muestra en el borde. Verifica el peso y la talla.</p>
                  }
                } @else {
                  <p class="text-xs text-slate-500">Ingresa peso, talla y semanas para ver el punto de la paciente en el gráfico.</p>
                }

                @if (gainRes(); as g) {
                  <div class="res">
                    <strong class="t">Aumento esperado en el embarazo: {{ g.total }}</strong>
                    <span>IMC antes del embarazo {{ fmt(g.preBmi) }} · {{ g.perWeek }} por semana</span>
                    @if (g.change !== null) { <span>Cambio de peso hasta hoy: {{ g.change > 0 ? '+' : '' }}{{ fmt(g.change) }} kg</span> }
                  </div>
                }
                <p class="text-[11px] text-slate-400 leading-relaxed">Para gestantes adultas con embarazo único. Fuentes: Atalah et al., Rev Med Chile 1997;125:1429-1436; puntos de corte de la Resolución 2465 de 2016 (Colombia).</p>
              } @else if (pregMode === 'fum') {
                <label class="block"><span class="lbl">Fecha de última menstruación (FUM)</span><input type="date" [(ngModel)]="lmp" class="inp" /></label>
                @if (preg(); as r) {
                  <div class="res"><b>{{ r.weeks }} semanas + {{ r.days }} días</b><span>Edad gestacional por FUM</span></div>
                  <div class="res"><b>{{ r.edd | date: 'dd/MM/yyyy' }}</b><span>Fecha probable de parto (regla de Naegele)</span></div>
                } @else if (lmp) {
                  <p class="text-xs text-amber-700">La fecha no puede ser futura.</p>
                }
              } @else {
                <label class="block"><span class="lbl">Fecha de la ecografía</span><input type="date" [(ngModel)]="ecoDate" class="inp" /></label>
                <div class="flex gap-1.5">
                  <button type="button" (click)="ecoMode = 'ga'" [class]="ecoMode === 'ga' ? 'tab on' : 'tab'">EG informada</button>
                  <button type="button" (click)="ecoMode = 'crl'" [class]="ecoMode === 'crl' ? 'tab on' : 'tab'">LCN (1.er trimestre)</button>
                </div>
                @if (ecoMode === 'ga') {
                  <div class="grid grid-cols-2 gap-3">
                    <label><span class="lbl">Semanas</span><input type="number" min="0" max="42" [(ngModel)]="ecoWeeks" class="inp" inputmode="numeric" /></label>
                    <label><span class="lbl">Días</span><input type="number" min="0" max="6" [(ngModel)]="ecoDays" class="inp" inputmode="numeric" /></label>
                  </div>
                } @else {
                  <label class="block"><span class="lbl">Longitud craneocaudal, LCN (mm) · 5 a 84</span><input type="number" min="0" step="0.1" [(ngModel)]="ecoCrl" class="inp" inputmode="decimal" /></label>
                  @if (ecoCrl && ecoGaDays() === null) { <p class="text-xs text-amber-700">La fórmula es válida para LCN entre 5 y 84 mm.</p> }
                }
                @if (eco(); as r) {
                  <div class="res"><b>{{ r.weeks }} semanas + {{ r.days }} días</b><span>Edad gestacional hoy por ecografía (en el estudio: {{ gaLabel(r.gaAtScanDays) }})</span></div>
                  <div class="res"><b>{{ r.edd | date: 'dd/MM/yyyy' }}</b><span>Fecha probable de parto por ecografía</span></div>
                  @if (ecoCompare(); as c) {
                    <div class="res" [class.warn]="c.redate">
                      <b>{{ c.diff }} día(s) de diferencia con la FUM</b>
                      <span>{{ c.redate ? 'Supera el umbral (' + c.threshold + ' días): se recomienda adoptar la fecha por ecografía.' : 'Dentro del umbral (' + c.threshold + ' días): se mantiene la fecha por FUM.' }}</span>
                    </div>
                  } @else {
                    <p class="text-[11px] text-slate-400">Opcional: ingresa la FUM en «Por FUM» para compararla y decidir si se redata el embarazo.</p>
                  }
                } @else if (ecoDate && (ecoWeeks !== null || ecoCrl)) {
                  <p class="text-xs text-amber-700">Revisa los datos: la edad gestacional resultante no puede ser negativa ni la fecha futura.</p>
                }
              }
            }
            @case ('parkland') {
              <div class="flex gap-1.5">
                <button type="button" (click)="setBurnMode('adult')" [class]="burnMode === 'adult' ? 'tab on' : 'tab'">Adulto</button>
                <button type="button" (click)="setBurnMode('child')" [class]="burnMode === 'child' ? 'tab on' : 'tab'">Niño / lactante</button>
                <button type="button" (click)="clearBurns()" class="tab ml-auto">Limpiar</button>
              </div>
              <p class="text-xs text-slate-500">Toca las regiones con quemadura de 2.º o 3.er grado: 1 clic = 50 %, 2 clics = 100 %, 3 clics = quitar. Los % corresponden a la tabla de {{ burnMode === 'adult' ? 'adulto' : 'niño' }}.</p>
              <svg viewBox="0 0 270 310" class="w-full max-w-xs mx-auto select-none" role="img" aria-label="Esquema corporal para seleccionar áreas quemadas">
                @for (v of views; track v.id) {
                  <text [attr.x]="v.x + 60" y="12" text-anchor="middle" font-size="10" font-weight="700" fill="#475569">{{ v.label }}</text>
                  <g [attr.transform]="'translate(' + v.x + ',18)'">
                    @for (r of regionsOf(v.id); track r.id) {
                      @if (regionPct(r) > 0) {
                        <rect [attr.x]="r.x" [attr.y]="r.y" [attr.width]="r.w" [attr.height]="r.h" [attr.rx]="r.rx"
                              [attr.fill]="regionFill(r.id)" stroke="#94a3b8" stroke-width="1" class="cursor-pointer" (click)="cycleRegion(r.id)">
                          <title>{{ r.label }} · {{ regionPct(r) }} %</title>
                        </rect>
                        <text [attr.x]="r.x + r.w / 2" [attr.y]="r.y + r.h / 2 + 3" text-anchor="middle" font-size="9" font-weight="700" fill="#334155" pointer-events="none">{{ regionPct(r) }}%</text>
                      }
                    }
                  </g>
                }
              </svg>

              <div class="grid grid-cols-2 gap-3">
                <label><span class="lbl">Peso (kg)</span><input type="number" min="0" step="0.1" [(ngModel)]="weight" class="inp" inputmode="decimal" /></label>
                <label><span class="lbl">Horas desde la quemadura</span><input type="number" min="0" step="0.5" [(ngModel)]="burnHours" class="inp" inputmode="decimal" /></label>
                <label><span class="lbl">% adicional disperso <em class="font-normal text-slate-400">(palma = 1 %)</em></span><input type="number" min="0" max="100" step="0.5" [(ngModel)]="burnExtra" class="inp" inputmode="decimal" /></label>
                <label><span class="lbl">Factor (mL/kg/%SCQ)</span>
                  <select [(ngModel)]="burnFactor" class="inp bg-white">
                    @if (burnMode === 'adult') {
                      <option [ngValue]="2">2 · adulto (ATLS / ABA)</option>
                      <option [ngValue]="3">3 · eléctrica / inhalación / retraso</option>
                    } @else {
                      <option [ngValue]="3">3 · niño (ATLS / ABA)</option>
                    }
                    <option [ngValue]="4">4 · Parkland clásico</option>
                  </select></label>
              </div>

              <div class="res" [ngClass]="burnTotal() >= burnThreshold() ? 'lv-high' : 'lv-low'">
                <b>{{ fmt(burnTotal(), 1) }} % SCQ</b>
                <span>{{ burnTotal() >= burnThreshold() ? 'Requiere reanimación con líquidos IV (SCQ ≥ ' + burnThreshold() + ' %).' : 'Por debajo del umbral de reanimación formal (' + burnThreshold() + ' %): hidratación oral o de mantenimiento según el caso.' }}</span>
              </div>

              @if (parkRes(); as r) {
                <div class="res"><b>{{ fmt(r.total24, 0) }} mL de Ringer lactato en 24 h</b><span>{{ burnFactor }} mL × {{ weight }} kg × {{ fmt(burnTotal(), 1) }} % (desde el momento de la quemadura)</span></div>
                <div class="res">
                  <b>{{ fmt(r.first8, 0) }} mL en las primeras 8 h</b>
                  <span>@if (r.firstRate !== null) { ≈ {{ fmt(r.firstRate, 0) }} mL/h durante las {{ fmt(8 - (burnHours || 0), 1) }} h restantes de este periodo } @else { Ya pasaron 8 h: reponer lo faltante de la 1.ª mitad con ritmo ajustado a la diuresis y sin bolos }</span>
                </div>
                <div class="res"><b>{{ fmt(r.next16, 0) }} mL en las siguientes 16 h</b><span>≈ {{ fmt(r.secondRate, 0) }} mL/h</span></div>
                @if (r.initialRate !== null) {
                  <div class="res"><b>Velocidad inicial ≈ {{ fmt(r.initialRate, 0) }} mL/h</b><span>Regla de 10 (ABA): %SCQ × 10 (+100 mL/h por cada 10 kg sobre 80 kg); luego ajustar cada hora</span></div>
                }
                @if (r.maintenancePerHour !== null) {
                  <div class="res"><b>+ Mantenimiento {{ fmt(r.maintenancePerHour, 0) }} mL/h ({{ fmt(r.maintenancePerDay!, 0) }} mL/día)</b><span>Holliday-Segar con dextrosa 5 % en Ringer lactato, en niños pequeños (&lt; 30 kg), además del cálculo anterior</span></div>
                }
                <div class="res"><b>Diuresis objetivo ≥ {{ fmt(r.urineTargetMlH, 0) }} mL/h</b><span>{{ r.urineTargetLabel }}: aumentar el ritmo 20–25 % si es menor, reducirlo si es mayor</span></div>
                <div class="mgmt">
                  <p class="font-bold text-slate-700 text-xs mb-1.5"><i class="fa-solid fa-stethoscope mr-1.5"></i>Manejo recomendado</p>
                  <ul>@for (m of burnManagement(); track m) { <li>{{ m }}</li> }</ul>
                </div>
              } @else {
                <p class="text-xs text-slate-500">Selecciona las áreas quemadas e ingresa el peso para calcular la reanimación.</p>
              }
              <p class="text-[11px] text-slate-400 leading-relaxed">Fuentes: ATLS 10.ª ed., guía de reanimación de la American Burn Association (2018–2022) y Parkland clásica. Solo cuentan quemaduras de 2.º y 3.er grado; no las de 1.er grado.</p>
            }
            @default {
              @if (tab === 'apend') {
                <div class="flex flex-wrap gap-1.5">
                  @for (s of apendScales; track s.id) {
                    <button type="button" (click)="apendTab = s.id" [class]="apendTab === s.id ? 'tab on' : 'tab'">{{ s.label }}</button>
                  }
                </div>
              }
              <ng-container [ngTemplateOutlet]="scaleTpl" />
            }
          }

          <ng-template #scaleTpl>
          @if (scale(); as sc) {
            <div>
              <p class="text-sm font-bold text-slate-800">{{ sc.title }}</p>
              <p class="text-xs text-slate-500">{{ sc.subtitle }}</p>
            </div>
            <div class="space-y-2">
              @for (it of sc.items; track it.key) {
                @switch (it.kind) {
                  @case ('check') {
                    <label class="chk">
                      <input type="checkbox" [checked]="!!ans()[it.key]" (change)="set(it.key, $any($event.target).checked ? 1 : 0)" />
                      <span class="flex-1">{{ it.label }}</span>
                      <em class="pts">{{ it.pts! > 0 ? '+' : '' }}{{ it.pts }}</em>
                    </label>
                  }
                  @case ('select') {
                    <label class="block"><span class="lbl">{{ it.label }} @if (sc.colorItems && itemPts(it)) { <em class="pts" [ngClass]="'p' + itemPts(it)">+{{ itemPts(it) }}</em> }</span>
                      <select [ngModel]="val(it)" (ngModelChange)="set(it.key, $event)" class="inp bg-white">
                        @for (o of it.options; track o.value) { <option [ngValue]="o.value">{{ o.label }}</option> }
                      </select></label>
                  }
                  @case ('num') {
                    <label class="block"><span class="lbl">{{ it.label }} ({{ it.unit }}) <em class="pts" [ngClass]="sc.colorItems ? 'p' + itemPts(it) : ''">{{ itemPts(it) > 0 ? '+' + itemPts(it) : '' }}</em></span>
                      <input type="number" min="0" [step]="it.step" [ngModel]="ans()[it.key]" (ngModelChange)="set(it.key, $event)" class="inp" inputmode="decimal" /></label>
                  }
                }
              }
            </div>
            @if (result(); as r) {
              <div class="res" [ngClass]="'lv-' + r.level">
                <b>{{ r.score }} / {{ r.max }} puntos</b>
                <strong class="t">{{ r.title }}</strong>
                <span>{{ r.detail }}</span>
              </div>
              <div class="mgmt">
                <p class="font-bold text-slate-700 text-xs mb-1.5"><i class="fa-solid fa-stethoscope mr-1.5"></i>Manejo médico recomendado</p>
                <ul>
                  @for (m of r.management; track m) { <li>{{ m }}</li> }
                </ul>
              </div>
            }
            @if (sc.notes) { <p class="text-[11px] text-slate-400 leading-relaxed">{{ sc.notes }}</p> }
          }
          </ng-template>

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
    .chk input { width: 1rem; height: 1rem; accent-color: #0d9488; flex-shrink: 0; }
    .pts { font-style: normal; font-size: 0.7rem; font-weight: 700; color: #0f766e; }
    .pts.p1, .pts.p2, .pts.p3 { padding: 0.05rem 0.45rem; border-radius: 9999px; color: #fff; }
    .pts.p1 { background: #15803d; }
    .pts.p2 { background: #c2410c; }
    .pts.p3 { background: #dc2626; }
    .res.lv-none { background: #f8fafc; border-color: #cbd5e1; }
    .res.lv-none b { color: #475569; }
    .res b.ink { color: #0f172a; }
    .res.warn { background: #fffbeb; border-color: #fcd34d; }
    .res.warn b { color: #b45309; }
    .res .t { font-size: 0.85rem; color: #0f172a; }
    .res.lv-low { background: #f0fdf4; border-color: #86efac; }
    .res.lv-low b { color: #15803d; }
    .res.lv-mid { background: #fffbeb; border-color: #fcd34d; }
    .res.lv-mid b { color: #b45309; }
    .res.lv-high { background: #fef2f2; border-color: #fca5a5; }
    .res.lv-high b { color: #b91c1c; }
    .mgmt { padding: 0.75rem 1rem; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 0.75rem; font-size: 0.75rem; color: #334155; }
    .mgmt ul { list-style: disc; padding-left: 1.1rem; display: flex; flex-direction: column; gap: 0.3rem; }
  `],
})
export class ClinicalCalculatorsModalComponent implements OnInit {
  readonly closed = output<void>();
  /** Calculadora (id de pestaña) con la que se abre el modal. */
  readonly initialTab = input<string>('bmi');

  readonly tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'bmi', label: 'IMC', icon: 'fa-weight-scale' },
    { id: 'apend', label: 'Apendicitis', icon: 'fa-notes-medical' },
    { id: 'renal', label: 'Función renal', icon: 'fa-droplet' },
    { id: 'fluids', label: 'Líquidos', icon: 'fa-bottle-droplet' },
    { id: 'glasgow', label: 'Glasgow', icon: 'fa-brain' },
    { id: 'cha', label: 'CHA₂DS₂-VASc', icon: 'fa-heart-pulse' },
    { id: 'preg', label: 'Embarazo', icon: 'fa-baby' },
    { id: 'parkland', label: 'Parkland (quemados)', icon: 'fa-fire' },
    ...SCALES.map((sc) => ({ id: sc.id, label: sc.label, icon: sc.icon })),
  ];
  tab: Tab = 'bmi';
  readonly apendScales = APPENDICITIS_SCALES;
  apendTab = APPENDICITIS_SCALES[0].id;

  ngOnInit(): void {
    const t = this.initialTab();
    if (this.tabs.some((x) => x.id === t)) this.tab = t;
  }

  weight: number | null = null;
  height: number | null = null;
  scr: number | null = null;
  renalCourse: RenalCourse = 'unknown';
  acr: number | null = null;
  renalDamage = false;
  renalDm = false;
  scrBase: number | null = null;
  aki48h = true;
  urine: UrineOutput = 'normal';
  akiDialysis = false;
  naU: number | null = null;
  naP: number | null = null;
  crU: number | null = null;
  age: number | null = null;
  sex: Sex = 'male';

  gcsE = 4;
  gcsV = 5;
  gcsM = 6;

  chaF = { chf: false, hypertension: false, diabetes: false, strokeTia: false, vascular: false, female: false, age: 0 as number };

  lmp = '';

  burnMode: BurnMode = 'adult';
  burns: Record<string, number> = {};
  burnHours: number | null = 0;
  burnExtra: number | null = null;
  burnFactor = 2;
  readonly views = [{ id: 'a' as const, label: 'ANTERIOR', x: 5 }, { id: 'p' as const, label: 'POSTERIOR', x: 145 }];
  pregMode: 'fum' | 'eco' | 'atalah' | 'meows' = 'fum';
  atalahWeek: number | null = null;
  preWeight: number | null = null;
  readonly plot = ATALAH_PLOT;
  readonly atalahAreas = atalahAreas();
  readonly atalahBmiTicks = [15, 20, 25, 30, 35, 40];
  readonly atalahWeekTicks = [6, 10, 15, 20, 25, 30, 35, 40];
  readonly aX = atalahX;
  readonly aY = atalahY;
  readonly labelY = atalahLabelY;
  ecoMode: 'ga' | 'crl' = 'ga';
  ecoDate = '';
  ecoWeeks: number | null = null;
  ecoDays: number | null = 0;
  ecoCrl: number | null = null;

  /** Respuestas por escala (cada una conserva las suyas al cambiar de pestaña). */
  private readonly answers = new Map<string, Answers>();
  private readonly tick = signal(0);

  fmt = (n: number, d = 1): string => String(round(n, d));

  bmiRes() { return bmi(this.weight ?? 0, this.height ?? 0); }
  egfr() { return egfrCkdEpi2021(this.scr ?? 0, this.age ?? 0, this.sex); }
  minorAge(): boolean { return this.age !== null && this.age > 0 && this.age < 18; }
  renal(): RenalResult | null {
    if (this.renalCourse === 'acute') {
      return classifyAki({
        scr: this.scr ?? 0, baseline: this.scrBase, within48h: this.aki48h,
        urine: this.urine, dialysis: this.akiDialysis,
      });
    }
    const egfr = this.minorAge() ? null : this.egfr();
    return egfr === null ? null : classifyKidney({
      egfr, course: this.renalCourse, acr: this.acr, otherDamage: this.renalDamage, diabetes: this.renalDm,
    });
  }
  fenaRes(): number | null {
    return this.renalCourse === 'acute' ? fena(this.naU ?? 0, this.naP ?? 0, this.crU ?? 0, this.scr ?? 0) : null;
  }
  fenaText = fenaPattern;
  cg() { return cockcroftGault(this.scr ?? 0, this.age ?? 0, this.weight ?? 0, this.sex); }
  fluids() { return hollidaySegar(this.weight ?? 0); }
  gcsText(): string { return glasgowCategory(this.gcsE + this.gcsV + this.gcsM); }
  cha() { return cha2ds2vasc({ ...this.chaF, age: this.chaF.age || 0 }); }
  preg() { return this.lmp ? pregnancy(new Date(this.lmp + 'T00:00:00')) : null; }

  /** Abre Atalah y propone las semanas ya calculadas por ecografía o FUM. */
  openAtalah(): void {
    this.pregMode = 'atalah';
    if (this.atalahWeek === null) this.atalahWeek = (this.eco() ?? this.preg())?.weeks ?? null;
  }
  atalahWeekOk(): boolean { return this.atalahWeek !== null && atalahCuts(this.atalahWeek) !== null; }
  atalahRes(): AtalahResult | null {
    const b = this.bmiRes();
    return b && this.atalahWeek !== null ? atalah(b.value, this.atalahWeek) : null;
  }
  /** Etiqueta del punto: cambia de lado para no salirse del gráfico. */
  atalahTag(r: AtalahResult): string {
    const x = atalahX(r.week);
    const y = atalahY(r.bmi);
    const left = x + 124 > ATALAH_PLOT.right ? x - 124 : x + 12;
    return `translate(${left},${y - 30 < ATALAH_PLOT.top ? y + 10 : y - 30})`;
  }
  /** Semana donde se rotulan las zonas, lejos del punto de la paciente. */
  atalahLabelWeek(): number {
    const r = this.atalahRes();
    return !r ? 24 : r.week < 19 ? 36 : 12;
  }
  atalahAria(): string {
    const r = this.atalahRes();
    return 'Gráfico de Atalah: IMC según semanas de gestación.' + (r ? ` Paciente: IMC ${r.bmi} en la semana ${r.week}, ${r.label.toLowerCase()}.` : '');
  }
  gainRes(): { total: string; perWeek: string; preBmi: number; change: number | null } | null {
    const pre = bmi(this.preWeight ?? 0, this.height ?? 0);
    const gain = pre && expectedGain(pre.value);
    return pre && gain ? { ...gain, preBmi: pre.value, change: this.weight ? this.weight - this.preWeight! : null } : null;
  }

  regionsOf(v: 'a' | 'p') { return BURN_REGIONS.filter((r) => r.view === v); }
  regionPct(r: { adult: number; child: number }): number { return this.burnMode === 'adult' ? r.adult : r.child; }
  regionFill(id: string): string {
    const f = this.burns[id] ?? 0;
    return f >= 1 ? '#ef4444' : f > 0 ? '#fca5a5' : '#f1f5f9';
  }
  cycleRegion(id: string): void {
    const f = this.burns[id] ?? 0;
    this.burns = { ...this.burns, [id]: f === 0 ? 0.5 : f === 0.5 ? 1 : 0 };
  }
  clearBurns(): void { this.burns = {}; this.burnExtra = null; }
  setBurnMode(m: BurnMode): void {
    this.burnMode = m;
    this.burnFactor = m === 'adult' ? 2 : 3;
  }
  burnTotal(): number { return Math.min(100, burnTbsa(this.burns, this.burnMode) + Math.max(0, this.burnExtra ?? 0)); }
  burnThreshold(): number { return this.burnMode === 'adult' ? 20 : 10; }
  parkRes() {
    return parkland({
      weightKg: this.weight ?? 0, tbsa: this.burnTotal(), hoursSinceBurn: this.burnHours ?? 0,
      factor: this.burnFactor, child: this.burnMode === 'child',
    });
  }
  burnManagement(): string[] {
    const child = this.burnMode === 'child';
    const m = [
      'Solución: Ringer lactato, sin bolos. Calcular desde la hora de la quemadura y ajustar el ritmo cada hora según la diuresis (no seguir la fórmula de forma rígida).',
      child
        ? 'Niños < 30 kg: diuresis 1 mL/kg/h; añadir mantenimiento con dextrosa 5 % en Ringer lactato. Vigilar glucemia.'
        : 'Adultos: diuresis 0,5 mL/kg/h (≈ 30–50 mL/h). Con sonda vesical y balance estricto.',
      'Evitar la sobrerreanimación («fluid creep»): reducir el ritmo si la diuresis supera el objetivo; riesgo de edema, síndrome compartimental y SDRA.',
      'Considerar albúmina 5 % como rescate si los requerimientos superan claramente lo calculado o en quemaduras extensas.',
      'Vía aérea: sospechar inhalación (hollín, voz ronca, quemaduras faciales); intubar de forma temprana si hay riesgo de edema.',
      'Analgesia IV (opioides titulados), profilaxis antitetánica, evitar hipotermia y cubrir con apósitos limpios y secos. Sin antibióticos profilácticos.',
      'Enfriar con agua corriente 15–25 °C durante 20 min en la primera hora; no usar hielo. Retirar joyas y ropa.',
      'Vigilar escaras circunferenciales (escarotomía) y rabdomiólisis en quemadura eléctrica (diuresis 1–1,5 mL/kg/h hasta aclarar la orina).',
      'Nutrición enteral temprana (< 24 h) si SCQ > 20 %.',
      'Derivar a unidad de quemados: SCQ ≥ 10 % de espesor parcial, cualquier espesor total, cara/manos/pies/genitales/articulaciones, eléctricas, químicas, inhalación o extremos de edad.',
    ];
    if (this.burnTotal() >= 50) m.splice(1, 0, 'SCQ ≥ 50 %: reanimación de alta complejidad; monitorización invasiva y manejo en centro de quemados.');
    return m;
  }

  ecoGaDays(): number | null {
    if (this.ecoMode === 'crl') {
      const d = this.ecoCrl ? gaDaysFromCrl(this.ecoCrl) : null;
      return d === null ? null : Math.round(d);
    }
    if (this.ecoWeeks === null || this.ecoWeeks < 0) return null;
    return this.ecoWeeks * 7 + Math.min(Math.max(this.ecoDays ?? 0, 0), 6);
  }
  eco() {
    const g = this.ecoGaDays();
    return this.ecoDate && g !== null ? pregnancyByUltrasound(new Date(this.ecoDate + 'T00:00:00'), g) : null;
  }
  /** Compara la FUM con la fecha por ecografía (criterio de redatación ACOG/AIUM/SMFM). */
  ecoCompare(): { diff: number; threshold: number; redate: boolean } | null {
    const e = this.eco();
    if (!e || !this.lmp) return null;
    const lmp = new Date(this.lmp + 'T00:00:00');
    if (isNaN(lmp.getTime())) return null;
    const diff = Math.abs(Math.round((e.lmpEquivalent.getTime() - lmp.getTime()) / 86400000));
    const threshold = redatingThresholdDays(e.gaAtScanDays);
    return { diff, threshold, redate: diff > threshold };
  }
  gaLabel(days: number): string { return `${Math.floor(days / 7)} s + ${days % 7} d`; }

  /** Escala visible: Apendicitis contiene dos y Embarazo incluye MEOWS. */
  private scaleId(): string {
    if (this.tab === 'apend') return this.apendTab;
    if (this.tab === 'preg' && this.pregMode === 'meows') return MEOWS.id;
    return this.tab;
  }
  scale(): ScaleDef | undefined { return scaleById(this.scaleId()); }
  ans(): Answers { this.tick(); return this.answers.get(this.scaleId()) ?? {}; }
  set(key: string, v: number | null): void {
    this.answers.set(this.scaleId(), { ...this.ans(), [key]: v });
    this.tick.update((x) => x + 1);
  }
  val(it: ScaleItem): number { return this.ans()[it.key] ?? defaultOf(it); }
  itemPts(it: ScaleItem): number { return itemScore(it, this.ans()); }
  result() {
    const sc = this.scale();
    return sc ? sc.interpret(scaleScore(sc, this.ans()), this.ans()) : null;
  }
}

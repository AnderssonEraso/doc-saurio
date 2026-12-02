/** Fórmulas clínicas puras (sin dependencias de Angular). Son una ayuda de cálculo: el criterio clínico es del médico. */

export type Sex = 'male' | 'female';

export function bmi(weightKg: number, heightCm: number): { value: number; category: string } | null {
  if (!(weightKg > 0) || !(heightCm > 0)) return null;
  const m = heightCm / 100;
  const value = weightKg / (m * m);
  const category =
    value < 18.5 ? 'Bajo peso' :
    value < 25 ? 'Peso normal' :
    value < 30 ? 'Sobrepeso' :
    value < 35 ? 'Obesidad grado I' :
    value < 40 ? 'Obesidad grado II' : 'Obesidad grado III';
  return { value, category };
}

/** Superficie corporal (Mosteller), m². */
export function bsa(weightKg: number, heightCm: number): number | null {
  if (!(weightKg > 0) || !(heightCm > 0)) return null;
  return Math.sqrt((heightCm * weightKg) / 3600);
}

/** Filtrado glomerular CKD-EPI 2021 (creatinina en mg/dL), mL/min/1.73 m². */
export function egfrCkdEpi2021(scr: number, age: number, sex: Sex): number | null {
  if (!(scr > 0) || !(age > 0)) return null;
  const kappa = sex === 'female' ? 0.7 : 0.9;
  const alpha = sex === 'female' ? -0.241 : -0.302;
  const ratio = scr / kappa;
  return (
    142 *
    Math.pow(Math.min(ratio, 1), alpha) *
    Math.pow(Math.max(ratio, 1), -1.2) *
    Math.pow(0.9938, age) *
    (sex === 'female' ? 1.012 : 1)
  );
}

/** Aclaramiento de creatinina Cockcroft-Gault, mL/min. */
export function cockcroftGault(scr: number, age: number, weightKg: number, sex: Sex): number | null {
  if (!(scr > 0) || !(age > 0) || !(weightKg > 0)) return null;
  const v = ((140 - age) * weightKg) / (72 * scr);
  return sex === 'female' ? v * 0.85 : v;
}

export function ckdStage(egfr: number): string {
  if (egfr >= 90) return 'G1 · Normal o alto';
  if (egfr >= 60) return 'G2 · Levemente disminuido';
  if (egfr >= 45) return 'G3a · Leve a moderadamente disminuido';
  if (egfr >= 30) return 'G3b · Moderada a gravemente disminuido';
  if (egfr >= 15) return 'G4 · Gravemente disminuido';
  return 'G5 · Falla renal';
}

/** Líquidos de mantenimiento Holliday-Segar. */
export function hollidaySegar(weightKg: number): { mlPerDay: number; mlPerHour: number } | null {
  if (!(weightKg > 0)) return null;
  let ml: number;
  if (weightKg <= 10) ml = weightKg * 100;
  else if (weightKg <= 20) ml = 1000 + (weightKg - 10) * 50;
  else ml = 1500 + (weightKg - 20) * 20;
  // Regla 4-2-1 para la velocidad horaria
  const perHour = weightKg <= 10 ? weightKg * 4 : weightKg <= 20 ? 40 + (weightKg - 10) * 2 : 60 + (weightKg - 20);
  return { mlPerDay: ml, mlPerHour: perHour };
}

export function glasgowCategory(total: number): string {
  if (total >= 13) return 'Traumatismo leve (13-15)';
  if (total >= 9) return 'Traumatismo moderado (9-12)';
  return 'Traumatismo grave (≤ 8)';
}

export interface Cha2ds2Input {
  chf: boolean;
  hypertension: boolean;
  age: number;
  diabetes: boolean;
  strokeTia: boolean;
  vascular: boolean;
  female: boolean;
}

export function cha2ds2vasc(i: Cha2ds2Input): { score: number; advice: string } {
  let score = 0;
  if (i.chf) score += 1;
  if (i.hypertension) score += 1;
  if (i.age >= 75) score += 2;
  else if (i.age >= 65) score += 1;
  if (i.diabetes) score += 1;
  if (i.strokeTia) score += 2;
  if (i.vascular) score += 1;
  if (i.female) score += 1;

  const lowThreshold = i.female ? 1 : 0;
  const advice =
    score <= lowThreshold
      ? 'Riesgo bajo: generalmente no requiere anticoagulación.'
      : score === lowThreshold + 1
        ? 'Riesgo intermedio: considerar anticoagulación según el caso.'
        : 'Riesgo alto: se recomienda anticoagulación.';
  return { score, advice };
}

/** Fecha probable de parto (regla de Naegele) y edad gestacional a partir de la FUM. */
export function pregnancy(lmp: Date, today: Date = new Date()): { edd: Date; weeks: number; days: number } | null {
  if (isNaN(lmp.getTime())) return null;
  const edd = new Date(lmp.getTime() + 280 * 86400000);
  const diff = Math.floor((today.getTime() - lmp.getTime()) / 86400000);
  if (diff < 0) return null;
  return { edd, weeks: Math.floor(diff / 7), days: diff % 7 };
}

export interface DoseInput {
  weightKg: number;
  mgPerKg: number;
  /** Tomas por día */
  timesPerDay: number;
  /** Concentración en mg por mL (opcional, para líquidos) */
  mgPerMl?: number;
  maxSingleMg?: number;
  maxDailyMg?: number;
  /** Si mgPerKg es por día (true) o por toma (false) */
  perDay: boolean;
}

export interface DoseResult {
  perDoseMg: number;
  dailyMg: number;
  perDoseMl: number | null;
  everyHours: number;
  warnings: string[];
}

export function calculateDose(i: DoseInput): DoseResult | null {
  if (!(i.weightKg > 0) || !(i.mgPerKg > 0) || !(i.timesPerDay > 0)) return null;
  const totalPerKg = i.perDay ? i.mgPerKg : i.mgPerKg * i.timesPerDay;
  let dailyMg = totalPerKg * i.weightKg;
  let perDoseMg = dailyMg / i.timesPerDay;
  const warnings: string[] = [];

  if (i.maxSingleMg && perDoseMg > i.maxSingleMg) {
    warnings.push(`La dosis por toma (${round(perDoseMg)} mg) supera el máximo por toma (${i.maxSingleMg} mg). Se limitó al máximo.`);
    perDoseMg = i.maxSingleMg;
    dailyMg = perDoseMg * i.timesPerDay;
  }
  if (i.maxDailyMg && dailyMg > i.maxDailyMg) {
    warnings.push(`La dosis diaria (${round(dailyMg)} mg) supera el máximo diario (${i.maxDailyMg} mg). Se limitó al máximo.`);
    dailyMg = i.maxDailyMg;
    perDoseMg = dailyMg / i.timesPerDay;
  }

  return {
    perDoseMg,
    dailyMg,
    perDoseMl: i.mgPerMl && i.mgPerMl > 0 ? perDoseMg / i.mgPerMl : null,
    everyHours: 24 / i.timesPerDay,
    warnings,
  };
}

export const round = (n: number, d = 1): number => {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
};

/* ───────────── Quemaduras: superficie corporal quemada (SCQ) y Parkland ───────────── */

export type BurnMode = 'adult' | 'child';

export interface BurnRegion {
  id: string;
  label: string;
  view: 'a' | 'p';
  /** % de superficie corporal total (regla de los 9 adulto / niño según tabla). */
  adult: number;
  child: number;
  /** Geometría dentro de una figura de 120 × 290. */
  x: number; y: number; w: number; h: number; rx: number;
}

const R = (id: string, label: string, view: 'a' | 'p', adult: number, child: number, x: number, y: number, w: number, h: number, rx = 6): BurnRegion =>
  ({ id, label, view, adult, child, x, y, w, h, rx });

/** Adulto: cabeza 9, tronco 36 (18+18), brazos 9 c/u, piernas 18 c/u, genitales 1. Niño: cabeza 18, tronco 36, brazos 9, piernas 14. */
export const BURN_REGIONS: BurnRegion[] = [
  // Vista anterior (a la izquierda del espectador = lado derecho del paciente)
  R('head-a', 'Cabeza (anterior)', 'a', 4.5, 9, 44, 2, 32, 38, 16),
  R('chest', 'Tórax anterior', 'a', 9, 9, 38, 44, 44, 46),
  R('abd', 'Abdomen anterior', 'a', 9, 9, 40, 92, 40, 44),
  R('genit', 'Genitales / periné', 'a', 1, 0, 52, 138, 16, 14, 4),
  R('arm-r-a', 'Brazo derecho (anterior)', 'a', 4.5, 4.5, 14, 46, 20, 100, 9),
  R('arm-l-a', 'Brazo izquierdo (anterior)', 'a', 4.5, 4.5, 86, 46, 20, 100, 9),
  R('leg-r-a', 'Pierna derecha (anterior)', 'a', 9, 7, 40, 154, 19, 132, 8),
  R('leg-l-a', 'Pierna izquierda (anterior)', 'a', 9, 7, 61, 154, 19, 132, 8),
  // Vista posterior (a la izquierda del espectador = lado izquierdo del paciente)
  R('head-p', 'Cabeza (posterior)', 'p', 4.5, 9, 44, 2, 32, 38, 16),
  R('uback', 'Espalda alta', 'p', 9, 9, 38, 44, 44, 46),
  R('lback', 'Espalda baja y glúteos', 'p', 9, 9, 40, 92, 40, 60),
  R('arm-l-p', 'Brazo izquierdo (posterior)', 'p', 4.5, 4.5, 14, 46, 20, 100, 9),
  R('arm-r-p', 'Brazo derecho (posterior)', 'p', 4.5, 4.5, 86, 46, 20, 100, 9),
  R('leg-l-p', 'Pierna izquierda (posterior)', 'p', 9, 7, 40, 154, 19, 132, 8),
  R('leg-r-p', 'Pierna derecha (posterior)', 'p', 9, 7, 61, 154, 19, 132, 8),
];

/** SCQ total: cada región aporta su % × fracción quemada (0–1). */
export function burnTbsa(fractions: Record<string, number>, mode: BurnMode): number {
  const total = BURN_REGIONS.reduce((s, r) => s + (mode === 'adult' ? r.adult : r.child) * (fractions[r.id] ?? 0), 0);
  return Math.min(100, total);
}

export interface ParklandInput {
  weightKg: number;
  tbsa: number;
  /** Horas transcurridas desde la quemadura (no desde la llegada). */
  hoursSinceBurn: number;
  /** mL/kg/%SCQ */
  factor: number;
  child: boolean;
}

export interface ParklandResult {
  total24: number;
  first8: number;
  next16: number;
  /** mL/h para completar la 1.ª mitad en lo que resta de las primeras 8 h (null si ya pasaron). */
  firstRate: number | null;
  secondRate: number;
  /** Velocidad inicial (regla de 10, solo adultos). */
  initialRate: number | null;
  maintenancePerHour: number | null;
  maintenancePerDay: number | null;
  urineTargetMlH: number;
  urineTargetLabel: string;
}

export function parkland(i: ParklandInput): ParklandResult | null {
  if (!(i.weightKg > 0) || !(i.tbsa > 0) || !(i.factor > 0)) return null;
  const total24 = i.factor * i.weightKg * i.tbsa;
  const first8 = total24 / 2;
  const next16 = total24 / 2;
  const elapsed = Math.max(0, i.hoursSinceBurn || 0);
  const firstRate = elapsed < 8 ? first8 / (8 - elapsed) : null;
  let initialRate: number | null = null;
  if (!i.child) {
    initialRate = i.tbsa * 10;
    if (i.weightKg > 80) initialRate += Math.ceil((i.weightKg - 80) / 10) * 100;
  }
  const maint = i.child ? hollidaySegar(i.weightKg) : null;
  const perKg = i.child && i.weightKg < 30 ? 1 : 0.5;
  return {
    total24, first8, next16, firstRate,
    secondRate: next16 / 16,
    initialRate,
    maintenancePerHour: maint ? maint.mlPerHour : null,
    maintenancePerDay: maint ? maint.mlPerDay : null,
    urineTargetMlH: perKg * i.weightKg,
    urineTargetLabel: `${perKg} mL/kg/h`,
  };
}

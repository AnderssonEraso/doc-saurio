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

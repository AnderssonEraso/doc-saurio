/**
 * Clasificación de la función renal (KDIGO: ERC 2024 y lesión renal aguda 2012).
 * Funciones puras: son una ayuda de apoyo, el criterio clínico es del médico.
 */
import { round } from './clinical-calc';

export type RenalCourse = 'unknown' | 'acute' | 'subacute' | 'chronic';
export type GStage = 'G1' | 'G2' | 'G3a' | 'G3b' | 'G4' | 'G5';
export type AStage = 'A1' | 'A2' | 'A3';
export type UrineOutput = 'normal' | 'u1' | 'u2' | 'u3';

export interface RenalResult {
  level: 'low' | 'mid' | 'high';
  /** Tipo y estadio, p. ej. "Enfermedad renal crónica · G3b A2" */
  title: string;
  detail: string;
  facts: string[];
  management: string[];
}

const G_LABEL: Record<GStage, string> = {
  G1: 'normal o alta (≥ 90)',
  G2: 'levemente disminuida (60–89)',
  G3a: 'leve a moderadamente disminuida (45–59)',
  G3b: 'moderada a gravemente disminuida (30–44)',
  G4: 'gravemente disminuida (15–29)',
  G5: 'falla renal (< 15)',
};
const A_LABEL: Record<AStage, string> = {
  A1: 'normal o levemente aumentada (< 30 mg/g)',
  A2: 'moderadamente aumentada (30–300 mg/g)',
  A3: 'gravemente aumentada (> 300 mg/g)',
};

/** La TFG se clasifica con el entero que se informa, para que número y categoría coincidan. */
export function gStage(egfr: number): GStage {
  const v = Math.round(egfr);
  return v >= 90 ? 'G1' : v >= 60 ? 'G2' : v >= 45 ? 'G3a' : v >= 30 ? 'G3b' : v >= 15 ? 'G4' : 'G5';
}

/** Relación albúmina/creatinina en orina, mg/g. */
export function aStage(acr: number): AStage {
  return acr < 30 ? 'A1' : acr <= 300 ? 'A2' : 'A3';
}

/** Mapa de riesgo KDIGO 2024: [riesgo 0–3, controles por año] para A1, A2 y A3. */
const RISK: Record<GStage, [number, string][]> = {
  G1: [[0, '1'], [1, '1'], [2, '3']],
  G2: [[0, '1'], [1, '1'], [2, '3']],
  G3a: [[1, '1'], [2, '2'], [3, '3']],
  G3b: [[2, '2'], [3, '3'], [3, '3']],
  G4: [[3, '3'], [3, '3'], [3, '4 o más']],
  G5: [[3, '4 o más'], [3, '4 o más'], [3, '4 o más']],
};
const RISK_LABEL = ['bajo', 'moderadamente aumentado', 'alto', 'muy alto'];

export function ckdRisk(g: GStage, a: AStage): { risk: number; label: string; visits: string } {
  const [risk, visits] = RISK[g][a === 'A1' ? 0 : a === 'A2' ? 1 : 2];
  return { risk, label: RISK_LABEL[risk], visits };
}

export interface CkdInput {
  egfr: number;
  course: Exclude<RenalCourse, 'acute'>;
  acr: number | null;
  /** Sedimento, imagen, histología, trasplante u otro daño distinto de la albuminuria. */
  otherDamage: boolean;
  diabetes: boolean;
}

export function classifyKidney(i: CkdInput): RenalResult {
  const g = gStage(i.egfr);
  const a = i.acr !== null && i.acr >= 0 ? aStage(i.acr) : null;
  const low = Math.round(i.egfr) < 60;
  const damage = i.otherDamage || (a !== null && a !== 'A1');
  const abnormal = low || damage;
  const isCkd = i.course === 'chronic' && abnormal;

  const facts = [`${g}: TFG ${G_LABEL[g]} mL/min/1,73 m².`];
  if (a) facts.push(`${a}: albuminuria ${A_LABEL[a]}.`);
  else facts.push('Falta la relación albúmina/creatinina en orina: es necesaria para completar la clasificación y el riesgo.');

  const m: string[] = [];
  if (!isCkd) {
    if (i.course === 'chronic') {
      return {
        level: 'low', title: `Sin criterios de enfermedad renal crónica · ${g}${a ? ' ' + a : ''}`,
        detail: a
          ? 'TFG ≥ 60 sin marcadores de daño renal.'
          : 'TFG ≥ 60: no se puede descartar ERC hasta medir la albuminuria y buscar otros marcadores de daño.',
        facts,
        management: ['Control periódico si hay diabetes, hipertensión, enfermedad cardiovascular o antecedente familiar.'],
      };
    }
    const sub = i.course === 'subacute';
    if (abnormal) {
      m.push(
        sub
          ? 'Buscar la causa y vigilar la recuperación; reclasificar a los 3 meses del inicio.'
          : 'Comparar con creatininas previas: si el aumento es reciente, evaluar como lesión renal aguda.',
        'Repetir creatinina y albuminuria. La enfermedad crónica se confirma si la alteración persiste más de 3 meses.',
        'Uroanálisis con sedimento y ecografía renal si no hay causa clara.',
        'Evitar AINE y otros nefrotóxicos; ajustar las dosis de medicamentos.',
      );
      if (Math.round(i.egfr) < 30) m.unshift('TFG < 30: valoración pronta por nefrología; revisar potasio, bicarbonato y signos de uremia o sobrecarga.');
    } else {
      m.push('Sin alteración con los datos ingresados. Completar con albuminuria si hay factores de riesgo.');
    }
    return {
      level: Math.round(i.egfr) < 30 ? 'high' : abnormal ? 'mid' : 'low',
      title: abnormal
        ? `${sub ? 'Posible enfermedad renal aguda (subaguda)' : 'Alteración renal de tiempo no definido'} · ${g}${a ? ' ' + a : ''}`
        : `Sin alteración renal evidente · ${g}${a ? ' ' + a : ''}`,
      detail: abnormal
        ? sub
          ? 'Alteración de más de 7 días y menos de 3 meses: todavía no se puede llamar crónica.'
          : 'Con un solo valor no se puede distinguir entre aguda y crónica. La categoría es provisional.'
        : 'TFG ≥ 60 sin marcadores de daño informados.',
      facts, management: m,
    };
  }

  const risk = a ? ckdRisk(g, a) : null;
  if (risk) {
    facts.push(`Riesgo de progresión y cardiovascular: ${risk.label}.`);
    facts.push(`Controles sugeridos de TFG y albuminuria: ${risk.visits} al año.`);
  }
  if (Math.round(i.egfr) < 30 || a === 'A3') {
    m.push('Remitir a nefrología (TFG < 30 o albuminuria > 300 mg/g).');
  }
  if (g === 'G5') m.push('Falla renal: valorar diálisis según síntomas, potasio, acidosis y sobrecarga; no solo por la TFG.');
  if (g === 'G4') m.push('Planear con nefrología la terapia de reemplazo renal (diálisis o trasplante) y proteger las venas de los brazos.');
  if (g === 'G3b' || g === 'G4' || g === 'G5') {
    m.push('Buscar complicaciones: hemoglobina, potasio, bicarbonato, calcio, fósforo, PTH y vitamina D.');
  }
  m.push('Presión arterial: PAS < 120 mmHg (medición estandarizada) si la tolera; individualizar en fragilidad o hipotensión postural.');
  if (a === 'A3' || a === 'A2') {
    m.push(
      a === 'A3' || i.diabetes
        ? 'IECA o ARA-II a la dosis máxima tolerada (no combinarlos). Controlar creatinina y potasio a las 2–4 semanas.'
        : 'Considerar IECA o ARA-II (no combinarlos). Controlar creatinina y potasio a las 2–4 semanas.',
    );
  }
  if (Math.round(i.egfr) >= 20 && (i.diabetes || (i.acr ?? 0) >= 200)) {
    m.push(`iSGLT2 indicado (TFG ≥ 20 con ${i.diabetes ? 'diabetes tipo 2' : 'albuminuria ≥ 200 mg/g'}); no usar en diabetes tipo 1 por esta indicación.`);
  }
  if (i.diabetes) {
    if (Math.round(i.egfr) < 30) m.push('Metformina: contraindicada con TFG < 30.');
    else if (Math.round(i.egfr) < 45) m.push('Metformina: reducir la dosis (máximo habitual 1 g/día) y no iniciarla con TFG 30–44.');
  }
  m.push('Estatina: recomendada desde los 50 años; en menores, según el riesgo cardiovascular.');
  m.push('Evitar AINE y otros nefrotóxicos; ajustar las dosis de medicamentos y precaución con contraste yodado.');

  return {
    level: risk ? (risk.risk >= 2 ? 'high' : risk.risk === 1 ? 'mid' : 'low') : Math.round(i.egfr) < 45 ? 'high' : 'mid',
    title: `Enfermedad renal crónica · ${g}${a ? ' ' + a : ''}`,
    detail: risk ? `Riesgo ${risk.label}.` : 'Riesgo sin calcular: falta la albuminuria.',
    facts, management: m,
  };
}

export interface AkiInput {
  scr: number;
  baseline: number | null;
  /** El aumento de la creatinina ocurrió en 48 h o menos. */
  within48h: boolean;
  urine: UrineOutput;
  dialysis: boolean;
}

/** Estadio KDIGO de lesión renal aguda: 0 = no cumple; null = faltan datos. */
export function akiStage(i: AkiInput): 0 | 1 | 2 | 3 | null {
  const urine = i.urine === 'u3' ? 3 : i.urine === 'u2' ? 2 : i.urine === 'u1' ? 1 : 0;
  let cr = 0;
  const hasCr = i.scr > 0 && !!i.baseline && i.baseline > 0;
  if (hasCr) {
    // Se redondea para que 1,3 − 1,0 cuente como 0,3
    const ratio = round(i.scr / i.baseline!, 2);
    const delta = round(i.scr - i.baseline!, 2);
    if (ratio >= 1.5 || (i.within48h && delta >= 0.3)) {
      cr = ratio >= 3 || i.scr >= 4 ? 3 : ratio >= 2 ? 2 : 1;
    }
  }
  if (i.dialysis) return 3;
  if (!hasCr && urine === 0) return null;
  return Math.max(cr, urine) as 0 | 1 | 2 | 3;
}

/** Fracción excretada de sodio (%). Sodio en mEq/L y creatinina en mg/dL. */
export function fena(naU: number, naP: number, crU: number, crP: number): number | null {
  if (!(naU > 0) || !(naP > 0) || !(crU > 0) || !(crP > 0)) return null;
  return ((naU * crP) / (naP * crU)) * 100;
}

export function fenaPattern(v: number): string {
  if (v < 1) return 'Sugiere causa prerrenal (hipovolemia, bajo gasto).';
  if (v <= 2) return 'Zona indeterminada: integrar con la clínica y el sedimento.';
  return 'Sugiere causa intrínseca (p. ej. necrosis tubular aguda).';
}

export function classifyAki(i: AkiInput): RenalResult | null {
  const stage = akiStage(i);
  if (stage === null) return null;
  const facts: string[] = [];
  if (i.baseline && i.baseline > 0 && i.scr > 0) {
    facts.push(`Creatinina ${round(i.scr / i.baseline, 2)} veces la basal (cambio de ${round(i.scr - i.baseline, 2)} mg/dL).`);
  } else {
    facts.push('Sin creatinina basal: el estadio podría ser mayor.');
  }
  facts.push('La TFG estimada no es fiable mientras la creatinina esté cambiando: no la uses para el estadio G.');

  if (stage === 0) {
    return {
      level: 'low', title: 'No cumple criterios de lesión renal aguda',
      detail: 'Con la creatinina y la diuresis ingresadas.', facts,
      management: ['Si la sospecha persiste, repetir creatinina en 24–48 h y vigilar la diuresis.'],
    };
  }
  const management = [
    'Buscar la causa: prerrenal (volumen, gasto cardíaco), intrínseca (sedimento, tóxicos, sepsis) o posrenal (obstrucción).',
    'Ecografía renal y vesical si se sospecha obstrucción o no hay causa clara.',
    'Optimizar volumen y presión según el estado del paciente; evitar la sobrecarga.',
    'Suspender nefrotóxicos (AINE, aminoglucósidos); revisar IECA/ARA-II, diuréticos, metformina y contraste.',
    'Vigilar creatinina, potasio, bicarbonato y diuresis; ajustar las dosis de medicamentos.',
  ];
  if (stage >= 2) management.unshift('Valoración por nefrología y vigilancia hospitalaria estrecha.');
  management.push('Diálisis urgente si hay hiperpotasemia, acidosis o sobrecarga refractarias, o complicaciones urémicas.');
  management.push('Reevaluar a los 3 meses para descartar enfermedad renal crónica.');
  return {
    level: stage === 1 ? 'mid' : 'high',
    title: `Lesión renal aguda · KDIGO ${stage}`,
    detail: ['', 'Estadio 1 (leve).', 'Estadio 2 (moderada).', 'Estadio 3 (grave).'][stage],
    facts, management,
  };
}

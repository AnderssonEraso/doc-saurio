/**
 * IMC para la edad gestacional (Atalah et al., Rev Med Chile 1997).
 * Puntos de corte: Resolución 2465 de 2016 (Colombia), cuadros 12 y 13.
 * Para gestantes adultas con embarazo único, semanas 6 a 42.
 */
import { round } from './clinical-calc';

export const ATALAH_MIN_WEEK = 6;
export const ATALAH_MAX_WEEK = 42;

/** Por semana desde la 6: [IMC mínimo adecuado, IMC mínimo de sobrepeso, IMC máximo de sobrepeso]. */
const CUTS: readonly (readonly [number, number, number])[] = [
  [20.0, 25.0, 30.0], [20.1, 25.0, 30.0], [20.2, 25.1, 30.1], [20.2, 25.2, 30.2], [20.3, 25.3, 30.2],
  [20.4, 25.4, 30.3], [20.5, 25.5, 30.3], [20.7, 25.7, 30.4], [20.8, 25.8, 30.5], [20.9, 25.9, 30.6],
  [21.1, 26.0, 30.7], [21.2, 26.1, 30.8], [21.3, 26.2, 30.9], [21.5, 26.3, 30.9], [21.6, 26.4, 31.0],
  [21.8, 26.5, 31.1], [21.9, 26.7, 31.2], [22.1, 26.8, 31.3], [22.3, 27.0, 31.5], [22.5, 27.1, 31.6],
  [22.7, 27.2, 31.7], [22.8, 27.4, 31.8], [23.0, 27.6, 31.9], [23.2, 27.7, 32.0], [23.4, 27.9, 32.1],
  [23.5, 28.0, 32.2], [23.7, 28.1, 32.3], [23.9, 28.2, 32.4], [24.0, 28.4, 32.5], [24.2, 28.5, 32.6],
  [24.3, 28.6, 32.7], [24.5, 28.8, 32.8], [24.6, 28.9, 32.9], [24.8, 29.0, 33.0], [25.0, 29.2, 33.1],
  [25.1, 29.3, 33.2], [25.1, 29.3, 33.2],
];

export type AtalahCategory = 'low' | 'normal' | 'over' | 'obese';

export const ATALAH_BANDS: readonly { id: AtalahCategory; label: string; color: string }[] = [
  { id: 'obese', label: 'Obesidad', color: '#f59331' },
  { id: 'over', label: 'Sobrepeso', color: '#f9ed4e' },
  { id: 'normal', label: 'IMC adecuado', color: '#78b8a8' },
  { id: 'low', label: 'Bajo peso', color: '#f0709f' },
];

export interface AtalahResult {
  bmi: number;
  week: number;
  category: AtalahCategory;
  label: string;
  color: string;
  /** Rango de IMC adecuado para esa semana. */
  normalRange: [number, number];
}

export function atalahCuts(week: number): readonly [number, number, number] | null {
  return CUTS[Math.floor(week) - ATALAH_MIN_WEEK] ?? null;
}

/** Usa semanas cumplidas y el IMC con un decimal, igual que la tabla. */
export function atalah(bmiValue: number, week: number): AtalahResult | null {
  const cuts = atalahCuts(week);
  if (!cuts || !(bmiValue > 0)) return null;
  const v = round(bmiValue, 1);
  const [normal, over, overMax] = cuts;
  const category: AtalahCategory = v < normal ? 'low' : v < over ? 'normal' : v <= overMax ? 'over' : 'obese';
  const band = ATALAH_BANDS.find((b) => b.id === category)!;
  return {
    bmi: v, week: Math.floor(week), category, color: band.color,
    label: `${band.label} para la edad gestacional`,
    normalRange: [normal, round(over - 0.1, 1)],
  };
}

/** Aumento de peso esperado en el embarazo según el IMC pregestacional (cuadro 13). */
export function expectedGain(preBmi: number): { total: string; perWeek: string } | null {
  if (!(preBmi > 0)) return null;
  const v = round(preBmi, 1);
  if (v < 20) return { total: '12 a 18 kg', perWeek: '400 a 600 g' };
  if (v < 25) return { total: '10 a 13 kg', perWeek: '330 a 430 g' };
  if (v < 30) return { total: '7 a 10 kg', perWeek: '230 a 330 g' };
  return { total: '6 a 7 kg', perWeek: '200 a 230 g' };
}

/* ─────────────── Geometría del gráfico (viewBox 0 0 400 320) ─────────────── */
export const ATALAH_PLOT = { left: 34, right: 390, top: 10, bottom: 280, minBmi: 15, maxBmi: 40 };

export const atalahX = (week: number): number =>
  ATALAH_PLOT.left + ((week - ATALAH_MIN_WEEK) / (ATALAH_MAX_WEEK - ATALAH_MIN_WEEK)) * (ATALAH_PLOT.right - ATALAH_PLOT.left);

/** Los IMC fuera de 15–40 se dibujan en el borde. */
export const atalahY = (bmiValue: number): number => {
  const { top, bottom, minBmi, maxBmi } = ATALAH_PLOT;
  const v = Math.min(maxBmi, Math.max(minBmi, bmiValue));
  return bottom - ((v - minBmi) / (maxBmi - minBmi)) * (bottom - top);
};

/** Altura del rótulo de una zona: su punto medio en esa semana. */
export function atalahLabelY(id: AtalahCategory, week: number): number {
  const [a, b, c] = atalahCuts(week)!;
  const { minBmi, maxBmi } = ATALAH_PLOT;
  const [from, to] = { low: [minBmi, a], normal: [a, b], over: [b, c], obese: [c, maxBmi] }[id];
  return atalahY((from + to) / 2) + 4;
}

/** Polígonos de las cuatro zonas. */
export function atalahAreas(): { id: AtalahCategory; label: string; color: string; points: string }[] {
  const edge = (i: 0 | 1 | 2) => CUTS.map((c, k) => [k + ATALAH_MIN_WEEK, c[i]] as const);
  const flat = (v: number) => [[ATALAH_MIN_WEEK, v], [ATALAH_MAX_WEEK, v]] as const;
  const { minBmi, maxBmi } = ATALAH_PLOT;
  const limits: Record<AtalahCategory, [readonly (readonly [number, number])[], readonly (readonly [number, number])[]]> = {
    low: [flat(minBmi), edge(0)],
    normal: [edge(0), edge(1)],
    over: [edge(1), edge(2)],
    obese: [edge(2), flat(maxBmi)],
  };
  return ATALAH_BANDS.map((b) => {
    const [bottom, top] = limits[b.id];
    const points = [...bottom, ...[...top].reverse()]
      .map(([w, v]) => `${round(atalahX(w), 1)},${round(atalahY(v), 1)}`)
      .join(' ');
    return { ...b, points };
  });
}

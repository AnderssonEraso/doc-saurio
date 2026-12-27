import { AkiInput, CkdInput, aStage, akiStage, ckdRisk, classifyAki, classifyKidney, fena, fenaPattern, gStage } from './clinical-renal';

const ckd = (o: Partial<CkdInput>) =>
  classifyKidney({ egfr: 50, course: 'chronic', acr: null, otherDamage: false, diabetes: false, ...o });
const aki = (o: Partial<AkiInput>) =>
  akiStage({ scr: 1, baseline: 1, within48h: true, urine: 'normal', dialysis: false, ...o });

describe('clasificación renal', () => {
  it('límites de TFG y albuminuria', () => {
    expect([90, 89, 60, 59, 45, 44, 30, 29, 15, 14].map(gStage)).toEqual(['G1', 'G2', 'G2', 'G3a', 'G3a', 'G3b', 'G3b', 'G4', 'G4', 'G5']);
    expect(gStage(59.6)).toBe('G2');
    expect([29, 30, 300, 301].map(aStage)).toEqual(['A1', 'A2', 'A2', 'A3']);
  });

  it('riesgo KDIGO', () => {
    expect(ckdRisk('G2', 'A1').label).toBe('bajo');
    expect(ckdRisk('G3a', 'A2').label).toBe('alto');
    expect(ckdRisk('G3b', 'A2').label).toBe('muy alto');
  });

  it('solo llama crónica a la alteración de más de 3 meses con daño o TFG < 60', () => {
    expect(ckd({ acr: 50 }).title).toBe('Enfermedad renal crónica · G3a A2');
    expect(ckd({ egfr: 95, acr: 10 }).title).toContain('Sin criterios');
    expect(ckd({ egfr: 95, acr: 50 }).title).toBe('Enfermedad renal crónica · G1 A2');
    expect(ckd({ egfr: 95, acr: 10, otherDamage: true }).title).toBe('Enfermedad renal crónica · G1 A1');
    expect(ckd({ course: 'unknown' }).title).toContain('no definido');
    expect(ckd({ course: 'subacute' }).title).toContain('Posible enfermedad renal aguda');
  });

  it('medicamentos según TFG', () => {
    const text = (o: Partial<CkdInput>) => ckd(o).management.join(' ');
    expect(text({ egfr: 25, diabetes: true })).toContain('contraindicada');
    expect(text({ egfr: 40, diabetes: true })).toContain('reducir la dosis');
    expect(text({ egfr: 19, diabetes: true })).not.toContain('iSGLT2');
    expect(text({ egfr: 50, acr: 200 })).toContain('iSGLT2');
  });

  it('estadios de lesión renal aguda', () => {
    expect(aki({ scr: 1.2 })).toBe(0);
    expect(aki({ scr: 1.3 })).toBe(1);
    expect(aki({ scr: 1.3, within48h: false })).toBe(0);
    expect(aki({ scr: 1.5, within48h: false })).toBe(1);
    expect(aki({ scr: 2 })).toBe(2);
    expect(aki({ scr: 3 })).toBe(3);
    expect(aki({ scr: 4, baseline: 3.6 })).toBe(3);
    expect(aki({ scr: 4.1, baseline: 4 })).toBe(0);
    expect(aki({ urine: 'u2' })).toBe(2);
    expect(aki({ dialysis: true })).toBe(3);
    expect(aki({ baseline: null })).toBeNull();
    expect(classifyAki({ scr: 2, baseline: 1, within48h: false, urine: 'u3', dialysis: false })?.title).toBe('Lesión renal aguda · KDIGO 3');
  });

  it('FENa', () => {
    expect(fena(10, 140, 100, 2)).toBeCloseTo(0.143, 2);
    expect(fena(0, 140, 100, 2)).toBeNull();
    expect(fenaPattern(0.5)).toContain('prerrenal');
    expect(fenaPattern(1.5)).toContain('indeterminada');
    expect(fenaPattern(3)).toContain('intrínseca');
  });
});

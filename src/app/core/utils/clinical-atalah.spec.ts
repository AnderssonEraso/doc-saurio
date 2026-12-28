import { atalah, atalahCuts, atalahX, atalahY, expectedGain } from './clinical-atalah';

const cat = (bmi: number, week: number) => atalah(bmi, week)?.category;

describe('Atalah', () => {
  it('cubre las semanas 6 a 42 con cortes que no descienden', () => {
    expect(atalahCuts(5)).toBeNull();
    expect(atalahCuts(43)).toBeNull();
    for (let w = 6; w <= 42; w++) {
      const c = atalahCuts(w)!;
      expect(c[0] < c[1] && c[1] < c[2]).toBe(true);
      if (w > 6) c.forEach((v, i) => expect(v).toBeGreaterThanOrEqual(atalahCuts(w - 1)![i]));
    }
  });

  it('coincide con filas de la Resolución 2465', () => {
    expect(atalahCuts(10)).toEqual([20.3, 25.3, 30.2]);
    expect(atalahCuts(20)).toEqual([21.6, 26.4, 31.0]);
    expect(atalahCuts(30)).toEqual([23.4, 27.9, 32.1]);
    expect(atalahCuts(40)).toEqual([25.0, 29.2, 33.1]);
    expect(atalahCuts(42)).toEqual([25.1, 29.3, 33.2]);
  });

  it('clasifica los límites', () => {
    expect([21.5, 21.6, 26.3, 26.4, 31, 31.1].map((b) => cat(b, 20))).toEqual(['low', 'normal', 'normal', 'over', 'over', 'obese']);
    expect(cat(25, 20.9)).toBe('normal');
    expect(cat(25, 5)).toBeUndefined();
    expect(cat(0, 20)).toBeUndefined();
    expect(atalah(24, 20)?.normalRange).toEqual([21.6, 26.3]);
  });

  it('aumento esperado y límites del gráfico', () => {
    expect([19.9, 20, 25, 30].map((b) => expectedGain(b)?.total)).toEqual(['12 a 18 kg', '10 a 13 kg', '7 a 10 kg', '6 a 7 kg']);
    expect([atalahX(6), atalahX(42), atalahY(15), atalahY(40), atalahY(50)]).toEqual([34, 390, 280, 10, 10]);
  });
});

import { Answers, MEOWS, itemScore, scaleScore } from './clinical-scales';

const ok: Answers = { pas: 120, pad: 75, fr: 16, fc: 80, temp: 36.5, o2: 0, con: 0 };
const res = (o: Answers) => {
  const a = { ...ok, ...o };
  return MEOWS.interpret(scaleScore(MEOWS, a), a);
};
const pts = (key: string, values: number[]) =>
  values.map((v) => itemScore(MEOWS.items.find((i) => i.key === key)!, { [key]: v }));

describe('MEOWS', () => {
  it('puntos en los límites de cada rango', () => {
    expect(pts('pas', [79, 80, 89, 90, 139, 140, 149, 150, 159, 160])).toEqual([3, 2, 2, 0, 0, 1, 1, 2, 2, 3]);
    expect(pts('pad', [89, 90, 99, 100, 109, 110])).toEqual([0, 1, 1, 2, 2, 3]);
    expect(pts('fr', [9, 10, 17, 18, 24, 25, 29, 30])).toEqual([3, 0, 0, 1, 1, 2, 2, 3]);
    expect(pts('fc', [59, 60, 110, 111, 149, 150])).toEqual([3, 0, 0, 2, 2, 3]);
    expect(pts('temp', [33.9, 34, 35, 35.1, 37.9, 38, 38.9, 39])).toEqual([3, 1, 1, 0, 0, 1, 1, 3]);
  });

  it('grado de respuesta y color', () => {
    expect(res({}).title).toBe('Sin alerta');
    expect(res({ pad: 95 }).level).toBe('low');
    expect(res({ pas: 145, pad: 95, fr: 20 }).level).toBe('low');
    expect(res({ con: 3 }).level).toBe('mid'); // un solo parámetro con 3
    expect(res({ pas: 155, pad: 105 }).level).toBe('mid');
    expect(res({ pas: 155, pad: 105, fr: 20 }).level).toBe('mid');
    expect(res({ pas: 165, pad: 115 }).level).toBe('high');
  });

  it('no da por normal una evaluación incompleta', () => {
    expect(res({ fc: null }).title).toBe('Faltan signos vitales');
    expect(res({ fc: null, pad: 95 }).detail).toContain('frecuencia cardíaca');
  });
});

/**
 * Escalas clínicas de puntaje (datos + interpretación), sin dependencias de Angular.
 * Son una ayuda de apoyo: el criterio clínico y los protocolos locales prevalecen.
 */

export type Answers = Record<string, number | null | undefined>;
export type Level = 'none' | 'low' | 'mid' | 'high';

export interface ScaleOption { value: number; label: string }

export interface ScaleItem {
  key: string;
  label: string;
  kind: 'check' | 'select' | 'num';
  /** check: puntos que suma al marcarlo (puede ser negativo). */
  pts?: number;
  /** select: el `value` de cada opción es sus puntos, salvo `scoring: false`. */
  options?: ScaleOption[];
  /** num: unidad y paso del campo; los puntos salen de `calc`. */
  unit?: string;
  step?: number;
  /** Puntaje calculado a partir de las respuestas (num, o select con regla propia). */
  calc?: (a: Answers) => number;
  /** false = dato auxiliar que no suma por sí mismo (p. ej. sexo para la Hb). */
  scoring?: boolean;
  group?: string;
}

export interface ScaleResult {
  score: number;
  max: number;
  level: Level;
  title: string;
  detail: string;
  management: string[];
}

export interface ScaleDef {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  icon: string;
  items: ScaleItem[];
  /** Colorea cada parámetro según sus puntos (1 verde, 2 naranja, 3 rojo). */
  colorItems?: boolean;
  interpret(score: number, a: Answers): ScaleResult;
  notes?: string;
}

const n = (a: Answers, k: string): number | null => {
  const v = a[k];
  return typeof v === 'number' && !isNaN(v) ? v : null;
};

/** Primer valor de un select (se usa cuando aún no se tocó el campo). */
export function defaultOf(it: ScaleItem): number {
  return it.kind === 'select' ? (it.options?.[0]?.value ?? 0) : 0;
}

export function itemScore(it: ScaleItem, a: Answers): number {
  if (it.scoring === false) return 0;
  if (it.calc) return it.calc(a);
  if (it.kind === 'check') return n(a, it.key) ? (it.pts ?? 1) : 0;
  if (it.kind === 'select') return n(a, it.key) ?? defaultOf(it);
  return 0;
}

export function scaleScore(def: ScaleDef, a: Answers): number {
  return def.items.reduce((s, it) => s + itemScore(it, a), 0);
}

const ck = (key: string, label: string, pts = 1, group?: string): ScaleItem => ({ key, label, kind: 'check', pts, group });

/* ───────────────────────────── CURB-65 ───────────────────────────── */
const curb65: ScaleDef = {
  id: 'curb65',
  label: 'CURB-65',
  title: 'CURB-65',
  subtitle: 'Gravedad de la neumonía adquirida en la comunidad',
  icon: 'fa-lungs',
  items: [
    ck('c', 'Confusión de nueva aparición (desorientación)'),
    ck('u', 'Urea > 42 mg/dL (BUN > 19 mg/dL; > 7 mmol/L)'),
    ck('r', 'Frecuencia respiratoria ≥ 30 /min'),
    ck('b', 'Presión arterial sistólica < 90 o diastólica ≤ 60 mmHg'),
    ck('a', 'Edad ≥ 65 años'),
  ],
  interpret(score) {
    if (score <= 1) {
      return {
        score, max: 5, level: 'low',
        title: 'Riesgo bajo · mortalidad a 30 días ≈ 0,6–2,7 %',
        detail: 'Candidato a manejo ambulatorio si no hay otros factores de gravedad ni problemas sociales o de vía oral.',
        management: [
          'Tratamiento ambulatorio con control a las 48–72 h.',
          'Sin comorbilidades: amoxicilina 1 g c/8 h, o doxiciclina 100 mg c/12 h; macrólido solo si la resistencia local es < 25 %.',
          'Con comorbilidades (EPOC, DM, ICC, hepática, renal, alcoholismo): amoxicilina-clavulanato + macrólido o doxiciclina, o fluoroquinolona respiratoria en monoterapia.',
          'Duración: mínimo 5 días y hasta alcanzar estabilidad clínica (afebril 48–72 h).',
        ],
      };
    }
    if (score === 2) {
      return {
        score, max: 5, level: 'mid',
        title: 'Riesgo intermedio · mortalidad a 30 días ≈ 6,8 %',
        detail: 'Considerar ingreso hospitalario (corta estancia / observación) o seguimiento ambulatorio muy estrecho.',
        management: [
          'Hospitalizar en sala; valorar SpO₂, gasometría, hemograma, función renal y hemocultivos.',
          'β-lactámico (ceftriaxona 1–2 g/día o ampicilina-sulbactam) + macrólido (azitromicina) o doxiciclina; alternativa: levofloxacino/moxifloxacino en monoterapia.',
          'Paso a vía oral al lograr estabilidad clínica.',
        ],
      };
    }
    return {
      score, max: 5, level: 'high',
      title: `Riesgo alto · mortalidad a 30 días ≈ ${score === 3 ? '14' : '27,8'} %`,
      detail: 'Neumonía grave: ingreso hospitalario; evaluar UCI, sobre todo con puntaje 4–5 o criterios de gravedad IDSA/ATS.',
      management: [
        'Ingreso y valoración de UCI (criterio mayor: shock séptico o ventilación mecánica; o ≥ 3 criterios menores).',
        'β-lactámico (ceftriaxona 2 g/día o ampicilina-sulbactam) + macrólido, o β-lactámico + fluoroquinolona respiratoria.',
        'Añadir cobertura para SAMR o Pseudomonas solo si hay factores de riesgo o aislamiento previo.',
        'Oxigenoterapia, líquidos guiados, hemocultivos y antígenos urinarios (neumococo/Legionella). Valorar hidrocortisona en neumonía grave con shock.',
      ],
    };
  },
  notes: 'Guías de referencia: ATS/IDSA 2019 y actualizaciones, BTS. Verifica resistencias y protocolos locales.',
};

/* ─────────────────────── Glasgow-Blatchford (HDA) ─────────────────────── */
const gbs: ScaleDef = {
  id: 'gbs',
  label: 'Glasgow-Blatchford',
  title: 'Glasgow-Blatchford (GBS)',
  subtitle: 'Hemorragia digestiva alta: riesgo de requerir intervención',
  icon: 'fa-droplet',
  items: [
    {
      key: 'sex', label: 'Sexo', kind: 'select', scoring: false,
      options: [{ value: 0, label: 'Masculino' }, { value: 1, label: 'Femenino' }],
    },
    {
      key: 'bun', label: 'Nitrógeno ureico (BUN)', kind: 'num', unit: 'mg/dL', step: 0.1,
      calc: (a) => {
        const v = n(a, 'bun');
        if (v === null) return 0;
        return v >= 70 ? 6 : v >= 28 ? 4 : v >= 22.4 ? 3 : v >= 18.2 ? 2 : 0;
      },
    },
    {
      key: 'hb', label: 'Hemoglobina', kind: 'num', unit: 'g/dL', step: 0.1,
      calc: (a) => {
        const v = n(a, 'hb');
        if (v === null || v <= 0) return 0;
        if (n(a, 'sex') === 1) return v < 10 ? 6 : v < 12 ? 1 : 0;
        return v < 10 ? 6 : v < 12 ? 3 : v < 13 ? 1 : 0;
      },
    },
    {
      key: 'sbp', label: 'Presión arterial sistólica', kind: 'num', unit: 'mmHg', step: 1,
      calc: (a) => {
        const v = n(a, 'sbp');
        if (v === null || v <= 0) return 0;
        return v < 90 ? 3 : v < 100 ? 2 : v < 110 ? 1 : 0;
      },
    },
    ck('hr', 'Frecuencia cardíaca ≥ 100 /min'),
    ck('mel', 'Melena'),
    ck('syn', 'Síncope', 2),
    ck('liv', 'Hepatopatía (enfermedad hepática conocida)', 2),
    ck('card', 'Insuficiencia cardíaca', 2),
  ],
  interpret(score, a) {
    const common = [
      'Evaluación ABC, dos accesos venosos periféricos y cristaloides según estado hemodinámico (evitar sobrerresucitación).',
      'Transfusión restrictiva: umbral Hb < 7 g/dL (objetivo 7–9); umbral 8 g/dL si hay enfermedad cardiovascular.',
      'Suspender AINE y valorar anticoagulantes/antiagregantes; el AAS en prevención secundaria suele mantenerse.',
    ];
    const varices = [
      'Si hay sospecha de hipertensión portal/cirrosis: terlipresina u octreótido IV desde la sospecha, ceftriaxona 1 g/24 h (hasta 7 días) y endoscopia en < 12 h.',
    ];
    if (score <= 1) {
      return {
        score, max: 23, level: 'low',
        title: 'Riesgo bajo de requerir intervención',
        detail: 'GBS 0–1: bajo riesgo de transfusión, endoscopia terapéutica o muerte. Las guías ACG 2021 y ESGE 2021 permiten el alta con endoscopia ambulatoria.',
        management: [
          'Manejo ambulatorio con endoscopia digestiva alta electiva (idealmente en < 72 h) y IBP oral.',
          'Dar signos de alarma: nueva melena/hematemesis, mareo, síncope.',
          ...common.slice(2),
        ],
      };
    }
    if (score < 7) {
      return {
        score, max: 23, level: 'mid',
        title: 'Riesgo intermedio de requerir intervención',
        detail: 'Hospitalizar y realizar endoscopia digestiva alta en las primeras 24 h tras la estabilización.',
        management: [
          ...common,
          'Endoscopia en ≤ 24 h desde la presentación, tras reanimación.',
          'Eritromicina 250 mg IV 30–120 min antes de la endoscopia para mejorar la visualización (si no hay QT largo).',
          'IBP IV (p. ej. pantoprazol/omeprazol 80 mg en bolo) según protocolo local; tras endoscopia con estigmas de alto riesgo, IBP en dosis altas por 72 h.',
          ...varices,
        ],
      };
    }
    return {
      score, max: 23, level: 'high',
      title: 'Riesgo alto de requerir intervención',
      detail: `GBS ≥ 7: alta probabilidad de necesitar transfusión o terapia endoscópica. Ingreso, monitorización estrecha y valorar UCI/unidad de cuidados intermedios${n(a, 'sbp') !== null && (n(a, 'sbp') as number) < 90 ? ' (hipotensión presente)' : ''}.`,
      management: [
        ...common,
        'Reanimación inmediata y endoscopia urgente (≤ 24 h; < 12 h si hay sospecha varicosa o inestabilidad).',
        'Eritromicina 250 mg IV previa a la endoscopia; IBP IV en dosis altas.',
        'Considerar protección de la vía aérea y acceso a cirugía/radiología intervencionista si falla el control endoscópico.',
        ...varices,
      ],
    };
  },
  notes: 'Guías de referencia: ACG 2021, ESGE 2021 (actualización) y Consenso Internacional. Puntaje máximo 23. Se usa BUN en mg/dL (urea en mg/dL ÷ 2,14).',
};

/* ───────────────────────────── NIHSS ───────────────────────────── */
const opt = (...labels: string[]): ScaleOption[] => labels.map((label, value) => ({ value, label: `${value} · ${label}` }));
const sel = (key: string, label: string, options: ScaleOption[]): ScaleItem => ({ key, label, kind: 'select', options });

const nihss: ScaleDef = {
  id: 'nihss',
  label: 'NIHSS',
  title: 'NIHSS',
  subtitle: 'Escala de ictus del NIH: gravedad del déficit neurológico',
  icon: 'fa-brain',
  items: [
    sel('1a', '1a. Nivel de conciencia', opt('Alerta', 'Somnoliento (despierta con estímulo menor)', 'Estuporoso (requiere estímulo repetido/doloroso)', 'Coma (solo reflejos)')),
    sel('1b', '1b. Preguntas de orientación (mes y edad)', opt('Ambas correctas', 'Una correcta', 'Ninguna correcta')),
    sel('1c', '1c. Órdenes (abrir/cerrar ojos y mano)', opt('Realiza ambas', 'Realiza una', 'Ninguna')),
    sel('2', '2. Mirada conjugada', opt('Normal', 'Parálisis parcial de la mirada', 'Desviación forzada / parálisis total')),
    sel('3', '3. Campo visual', opt('Sin pérdida', 'Hemianopsia parcial', 'Hemianopsia completa', 'Hemianopsia bilateral / ceguera')),
    sel('4', '4. Parálisis facial', opt('Normal', 'Paresia leve', 'Parálisis parcial (inferior total)', 'Parálisis completa')),
    sel('5a', '5a. Brazo izquierdo (10 s)', opt('Sin caída', 'Caída parcial antes de 10 s', 'Cae pero vence gravedad', 'Sin esfuerzo contra gravedad', 'Sin movimiento')),
    sel('5b', '5b. Brazo derecho (10 s)', opt('Sin caída', 'Caída parcial antes de 10 s', 'Cae pero vence gravedad', 'Sin esfuerzo contra gravedad', 'Sin movimiento')),
    sel('6a', '6a. Pierna izquierda (5 s)', opt('Sin caída', 'Caída parcial antes de 5 s', 'Cae pero vence gravedad', 'Sin esfuerzo contra gravedad', 'Sin movimiento')),
    sel('6b', '6b. Pierna derecha (5 s)', opt('Sin caída', 'Caída parcial antes de 5 s', 'Cae pero vence gravedad', 'Sin esfuerzo contra gravedad', 'Sin movimiento')),
    sel('7', '7. Ataxia de extremidades', opt('Ausente', 'Presente en un miembro', 'Presente en dos miembros')),
    sel('8', '8. Sensibilidad', opt('Normal', 'Pérdida leve a moderada', 'Pérdida severa o total')),
    sel('9', '9. Lenguaje (mejor lenguaje)', opt('Sin afasia', 'Afasia leve a moderada', 'Afasia grave', 'Mutismo / afasia global')),
    sel('10', '10. Disartria', opt('Normal', 'Leve a moderada', 'Grave / ininteligible')),
    sel('11', '11. Extinción / inatención', opt('Sin anormalidad', 'Inatención en una modalidad', 'Hemi-inatención grave o en más de una modalidad')),
  ],
  interpret(score) {
    const acute = [
      'Activar código ictus; anotar la hora de inicio o la última vez visto asintomático. Glucemia capilar y TC craneal sin contraste ± angio-TC/perfusión.',
      'Trombólisis IV (alteplasa 0,9 mg/kg, máx. 90 mg, o tenecteplasa 0,25 mg/kg, máx. 25 mg) dentro de 4,5 h del inicio si hay déficit incapacitante y no hay contraindicaciones; PA < 185/110 mmHg antes y < 180/105 mmHg después.',
      'Trombectomía mecánica en oclusión de gran vaso (carótida interna / ACM M1-M2) hasta 6 h, y hasta 24 h con selección por neuroimagen.',
    ];
    if (score === 0) {
      return { score, max: 42, level: 'low', title: 'Sin déficit neurológico (0)', detail: 'Sin síntomas medibles en la escala. Si hubo síntomas transitorios, manejar como AIT.', management: ['Estudio urgente de AIT (ABCD²/neuroimagen, vascular y cardiaco) y antiagregación según protocolo.'] };
    }
    if (score <= 4) {
      return {
        score, max: 42, level: 'low', title: 'Ictus leve (1–4)',
        detail: 'Déficit leve. Considerar trombólisis solo si el déficit es incapacitante (afasia, hemianopsia, déficit motor que limita la función).',
        management: [
          'Si el déficit no es incapacitante y NIHSS ≤ 3: doble antiagregación (AAS + clopidogrel) por 21 días iniciada < 24 h (CHANCE/POINT).',
          ...acute.slice(0, 2),
          'Ingreso en unidad de ictus, monitorización neurológica, glucemia, temperatura y deglución.',
        ],
      };
    }
    if (score <= 15) {
      return { score, max: 42, level: 'mid', title: 'Ictus moderado (5–15)', detail: 'NIHSS ≥ 6 sugiere oclusión de gran vaso: valorar angio-TC y centro con trombectomía.', management: [...acute, 'Ingreso en unidad de ictus. AAS 160–325 mg a las 24 h si no se hizo trombólisis (tras TC de control).'] };
    }
    if (score <= 20) {
      return { score, max: 42, level: 'high', title: 'Ictus moderado-grave (16–20)', detail: 'Alta probabilidad de oclusión de gran vaso. Traslado urgente a centro con capacidad de trombectomía.', management: [...acute, 'Valorar UCI/unidad de ictus, vigilar edema cerebral y vía aérea.'] };
    }
    return { score, max: 42, level: 'high', title: 'Ictus grave (21–42)', detail: 'Déficit grave con pronóstico reservado. Individualizar la terapia de reperfusión (neuroimagen, comorbilidad, expectativas).', management: [...acute, 'Cuidados neurocríticos; vigilar infarto maligno (valorar hemicraniectomía descompresiva en < 60 años) y vía aérea.'] };
  },
  notes: 'Guías de referencia: AHA/ASA 2019 y actualizaciones, ESO. Puntaje 0–42. Evalúa en el orden de la escala y puntúa lo que el paciente hace, no lo que se supone que hará.',
};

/* ─────────────────────── TIMI SCASEST (AI/IAMSEST) ─────────────────────── */
const timiNste: ScaleDef = {
  id: 'timi-nste',
  label: 'TIMI SCASEST',
  title: 'TIMI Risk Score · SCASEST',
  subtitle: 'Angina inestable / IAM sin elevación del ST (7 variables)',
  icon: 'fa-heart-pulse',
  items: [
    ck('age', 'Edad ≥ 65 años'),
    ck('rf', '≥ 3 factores de riesgo coronario (HTA, dislipidemia, DM, tabaquismo, antecedente familiar)'),
    ck('cad', 'Enfermedad coronaria conocida (estenosis ≥ 50 %)'),
    ck('asa', 'Uso de ácido acetilsalicílico en los últimos 7 días'),
    ck('ang', 'Angina grave reciente (≥ 2 episodios en 24 h)'),
    ck('st', 'Desviación del segmento ST ≥ 0,5 mm'),
    ck('mk', 'Marcadores cardiacos elevados (troponina/CK-MB)'),
  ],
  interpret(score) {
    const common = 'Antiagregación (AAS 150–300 mg de carga), anticoagulación parenteral (enoxaparina o fondaparinux/HNF), estatina de alta intensidad y control del dolor.';
    if (score <= 2) {
      return {
        score, max: 7, level: 'low',
        title: `Riesgo bajo · eventos a 14 días ≈ ${score <= 1 ? '4,7' : '8,3'} %`,
        detail: 'Muerte, IAM o revascularización urgente a 14 días.',
        management: [
          'Observación con ECG seriados y troponina de alta sensibilidad (protocolo 0/1 h o 0/2 h de la ESC).',
          'Si se descarta IAM y no hay inestabilidad: prueba funcional o angio-TC coronaria y alta con seguimiento.',
        ],
      };
    }
    if (score <= 4) {
      return {
        score, max: 7, level: 'mid',
        title: `Riesgo intermedio · eventos a 14 días ≈ ${score === 3 ? '13,2' : '19,9'} %`,
        detail: 'Ingreso hospitalario con monitorización.',
        management: [common, 'Estrategia invasiva dentro de 24–72 h (coronariografía) según GRACE/criterios de riesgo.', 'Betabloqueante si no hay contraindicación; nitratos para el dolor.'],
      };
    }
    return {
      score, max: 7, level: 'high',
      title: `Riesgo alto · eventos a 14 días ≈ ${score === 5 ? '26,2' : '40,9'} %`,
      detail: 'Ingreso en unidad coronaria/cuidados intermedios.',
      management: [
        common,
        'Estrategia invasiva temprana (< 24 h); inmediata (< 2 h) si hay angina refractaria, inestabilidad hemodinámica/eléctrica o insuficiencia cardiaca aguda.',
        'Segundo antiagregante (P2Y12) según la estrategia y el riesgo de sangrado. Betabloqueante, IECA/ARA-II si hay disfunción VI.',
      ],
    };
  },
  notes: 'Antman et al., JAMA 2000. La ESC 2023 recomienda apoyar la decisión en GRACE y troponina de alta sensibilidad; TIMI es complementaria.',
};

/* ─────────────────────────── TIMI SCACEST (IAMCEST) ─────────────────────────── */
const timiSte: ScaleDef = {
  id: 'timi-ste',
  label: 'TIMI SCACEST',
  title: 'TIMI Risk Score · SCACEST',
  subtitle: 'Infarto con elevación del ST: mortalidad a 30 días',
  icon: 'fa-heart-crack',
  items: [
    sel('age', 'Edad', [
      { value: 0, label: '< 65 años (0)' },
      { value: 2, label: '65–74 años (+2)' },
      { value: 3, label: '≥ 75 años (+3)' },
    ]),
    ck('dm', 'Diabetes, hipertensión o angina previas'),
    ck('sbp', 'Presión arterial sistólica < 100 mmHg', 3),
    ck('hr', 'Frecuencia cardiaca > 100 /min', 2),
    ck('killip', 'Killip II–IV (insuficiencia cardiaca / edema / shock)', 2),
    ck('wt', 'Peso < 67 kg'),
    ck('ant', 'Elevación del ST anterior o BRIHH'),
    ck('time', 'Tiempo hasta el tratamiento > 4 h'),
  ],
  interpret(score) {
    const mort = ['0,8', '1,6', '2,2', '4,4', '7,3', '12,4', '16,1', '23,4', '26,8'];
    const m = score >= 9 ? '35,9' : mort[score];
    const reperf = [
      'Reperfusión inmediata: ICP primaria (objetivo ≤ 90 min desde el primer contacto; ESC 2023: ≤ 120 min desde el diagnóstico). Si no es posible, fibrinólisis en ≤ 10 min del diagnóstico y ICP a las 2–24 h.',
      'AAS 150–300 mg + P2Y12 (ticagrelor 180 mg o prasugrel 60 mg) y anticoagulación (HNF/enoxaparina). Estatina de alta intensidad. Oxígeno solo si SpO₂ < 90 %.',
    ];
    const level: Level = score <= 2 ? 'low' : score <= 4 ? 'mid' : 'high';
    return {
      score, max: 14, level,
      title: `Mortalidad a 30 días ≈ ${m} %`,
      detail: level === 'low' ? 'Riesgo bajo.' : level === 'mid' ? 'Riesgo intermedio.' : score >= 7 ? 'Riesgo muy alto.' : 'Riesgo alto.',
      management: [
        ...reperf,
        level === 'high'
          ? 'Ingreso en UCI coronaria: monitorización continua, considerar soporte hemodinámico/shock cardiogénico (ICP urgente de la culpable).'
          : 'Ingreso en unidad coronaria; betabloqueante, IECA/ARA-II y estratificación de la FEVI al alta.',
      ],
    };
  },
  notes: 'Morrow et al., Circulation 2000. Puntaje 0–14. No retrases la reperfusión por calcular la escala.',
};

/* ───────────────────────── Wells TVP (según tabla) ───────────────────────── */
const wells: ScaleDef = {
  id: 'wells',
  label: 'Wells TVP',
  title: 'Criterios de Wells · TVP',
  subtitle: 'Probabilidad clínica de trombosis venosa profunda',
  icon: 'fa-bandage',
  items: [
    ck('cancer', 'Neoplasia activa'),
    ck('para', 'Parálisis, paresia o inmovilización con yeso de EEII'),
    ck('immob', 'Inmovilización o cirugía mayor reciente'),
    ck('pain', 'Dolor localizado a nivel de EEII'),
    ck('swell', 'Tumefacción en EEII'),
    ck('asym', 'Asimetría de perímetros > 3 cm en tobillo'),
    ck('pit', 'Edema con fóvea en la pierna afectada'),
    ck('veins', 'Venas superficiales dilatadas'),
    ck('alt', 'Diagnóstico alternativo tan o más probable que TVP', -2),
  ],
  interpret(score) {
    if (score < 1) {
      return {
        score, max: 8, level: 'low', title: 'Probabilidad baja (≤ 0)', detail: 'Riesgo de TVP ≈ 5 %.',
        management: ['Solicitar dímero D (alta sensibilidad): si es negativo, se descarta TVP.', 'Si el dímero D es positivo, realizar ecografía Doppler de compresión.'],
      };
    }
    if (score <= 2) {
      return {
        score, max: 8, level: 'mid', title: 'Probabilidad intermedia (1–2)', detail: 'Riesgo de TVP ≈ 17 %.',
        management: ['Dímero D: si es negativo, se descarta TVP; si es positivo, ecografía Doppler de compresión.', 'Si no se puede obtener ecografía en < 4 h y el dímero D es positivo: considerar dosis de anticoagulante empírica hasta confirmar o descartar.'],
      };
    }
    return {
      score, max: 8, level: 'high', title: 'Probabilidad alta (> 2)', detail: 'Riesgo de TVP ≈ 53 %.',
      management: ['Ecografía Doppler de compresión directamente (el dímero D no descarta en este grupo).', 'Si la ecografía se retrasa: iniciar anticoagulación empírica (HBPM/rivaroxaban/apixaban) tras descartar contraindicaciones.', 'Si el estudio inicial es negativo y la sospecha persiste: repetir ecografía en 5–7 días.'],
    };
  },
  notes: 'Basada en la tabla de Wells (TVP) proporcionada: +1 por cada criterio y −2 si hay un diagnóstico alternativo probable. Baja < 1 · intermedia 1–2 · alta > 2.',
};

/* ───────────────────────────── SAD PERSONS ───────────────────────────── */
const sadPersons: ScaleDef = {
  id: 'sad',
  label: 'SAD PERSONS',
  title: 'SAD PERSONS',
  subtitle: 'Riesgo de suicidio',
  icon: 'fa-hand-holding-heart',
  items: [
    ck('s', 'S · Sexo masculino'),
    ck('a', 'A · Edad < 19 o > 45 años'),
    ck('d', 'D · Depresión / desesperanza'),
    ck('p', 'P · Intento de suicidio previo o internación psiquiátrica'),
    ck('e', 'E · Abuso de etanol (alcohol) u otras sustancias'),
    ck('r', 'R · Pérdida del pensamiento racional (psicosis, alucinaciones)'),
    ck('so', 'S · Falta de soporte social'),
    ck('o', 'O · Plan de suicidio organizado'),
    ck('n', 'N · Sin pareja (soltero, separado, viudo, divorciado)'),
    ck('si', 'S · Enfermedad física crónica o grave'),
  ],
  interpret(score) {
    const always = 'Preguntar directamente por ideación, plan, intención y acceso a medios letales; esta escala no reemplaza la entrevista (considerar C-SSRS).';
    if (score <= 2) {
      return {
        score, max: 10, level: 'low', title: 'Riesgo suicida bajo',
        detail: 'Riesgo mental bajo: sin indicación de hospitalización por este puntaje.',
        management: ['Manejo ambulatorio con seguimiento y control en pocos días.', always, 'Educar a paciente y familia sobre signos de alarma y recursos de ayuda (línea de crisis).'],
      };
    }
    if (score <= 4) {
      return {
        score, max: 10, level: 'mid', title: 'Riesgo suicida bajo a moderado',
        detail: 'Riesgo mental moderado: requiere valoración psiquiátrica y seguimiento estrecho.',
        management: ['Valoración por psiquiatría/salud mental; seguimiento ambulatorio cercano (24–72 h).', 'Plan de seguridad escrito, restricción de medios letales y red de apoyo comprometida.', 'Considerar hospitalización si hay plan, intención, psicosis o apoyo insuficiente.', always],
      };
    }
    if (score <= 6) {
      return {
        score, max: 10, level: 'high', title: 'Riesgo suicida moderado a alto',
        detail: 'Riesgo mental alto: valoración psiquiátrica urgente; considerar fuertemente la hospitalización.',
        management: ['Valoración psiquiátrica urgente; no dejar solo al paciente mientras tanto.', 'Hospitalización o vigilancia estrecha si hay plan, intención o falta de soporte.', 'Retirar medios letales del entorno; tratar la depresión, la intoxicación o el abuso de sustancias.', always],
      };
    }
    return {
      score, max: 10, level: 'high', title: 'Riesgo suicida alto',
      detail: 'Riesgo mental muy alto: emergencia psiquiátrica. Hospitalización inmediata.',
      management: ['Hospitalización inmediata (valorar involuntaria si lo requiere la normativa local) con vigilancia continua 1:1.', 'Evaluación psiquiátrica urgente; estabilización médica; retirar objetos peligrosos.', 'Contactar a familiares y asegurar el traslado seguro.', always],
    };
  },
  notes: 'Patterson et al., 1983. Su validez predictiva es limitada: úsala como guía de entrevista y no como único criterio de decisión.',
};

/* ───────────────────────────── Apendicitis ───────────────────────────── */
const alvarado: ScaleDef = {
  id: 'alvarado',
  label: 'Alvarado (adultos)',
  title: 'Escala de Alvarado modificada',
  subtitle: 'Probabilidad de apendicitis aguda (MANTRELS)',
  icon: 'fa-notes-medical',
  items: [
    ck('m', 'M · Migración del dolor'),
    ck('a', 'A · Anorexia'),
    ck('n', 'N · Náuseas y vómito'),
    ck('t', 'T · Hipersensibilidad en cuadrante inferior derecho', 2),
    ck('r', 'R · Rebote (signo de Blumberg)'),
    ck('e', 'E · Elevación de la temperatura > 38 °C'),
    ck('l', 'L · Leucocitosis > 10.000 /mm³', 2),
    ck('s', 'S · Desviación a la izquierda (neutrofilia > 75 %)'),
  ],
  interpret(score) {
    if (score <= 4) {
      return {
        score, max: 10, level: 'low',
        title: score === 0 ? 'Sin criterios marcados' : 'Apendicitis poco probable · ≈ 30 %',
        detail: 'Considerar otras causas: es difícil, pero no imposible, que se trate de apendicitis aguda.',
        management: [
          'Manejo conservador y búsqueda de diagnósticos alternativos.',
          'Reevaluar si el dolor persiste o cambia; explicar signos de alarma.',
        ],
      };
    }
    if (score <= 6) {
      return {
        score, max: 10, level: 'mid',
        title: 'Posible apendicitis · ≈ 66 %',
        detail: 'Cuadro posible, pero con manifestaciones no diagnósticas.',
        management: [
          'Observación e ingreso hospitalario, con reevaluación clínica seriada.',
          'Realizar TAC. En embarazo, preferir ecografía o resonancia.',
        ],
      };
    }
    return {
      score, max: 10, level: 'high',
      title: 'Apendicitis muy probable · ≈ 93 %',
      detail: 'Puntaje de alta certeza de apendicitis aguda.',
      management: ['Valoración urgente por cirugía: la escala indica tratamiento quirúrgico.'],
    };
  },
  notes: 'Fuentes: Motta-Ramírez et al., Rev Sanid Milit Mex 2017;71:321-331. Díaz-Barrientos et al., Rev Gastroenterol Mex 2018;83(2):112-116.',
};

const pas: ScaleDef = {
  id: 'pas',
  label: 'PAS (pediátrica)',
  title: 'Pediatric Appendicitis Score (PAS)',
  subtitle: 'Probabilidad de apendicitis aguda de 1 a 17 años',
  icon: 'fa-child',
  items: [
    ck('an', 'Anorexia'),
    ck('nv', 'Náuseas o vómito'),
    ck('mi', 'Migración del dolor'),
    ck('fi', 'Fiebre > 38 °C'),
    ck('to', 'Dolor con la tos, la percusión o al saltar', 2),
    ck('fid', 'Hipersensibilidad en cuadrante inferior derecho', 2),
    ck('leu', 'Leucocitos > 10.000 /mm³'),
    ck('neu', 'Neutrófilos más cayados > 7.500 /mm³'),
  ],
  interpret(score) {
    if (score <= 2) {
      return {
        score, max: 10, level: 'low',
        title: 'Riesgo bajo · ≈ 2 % de apendicitis',
        detail: 'Apendicitis aguda poco probable.',
        management: [
          'Buscar otras causas del dolor abdominal.',
          'Si se da de alta, explicar signos de alarma y reevaluar si el dolor persiste.',
        ],
      };
    }
    if (score <= 6) {
      return {
        score, max: 10, level: 'mid',
        title: 'Indeterminado para apendicitis',
        detail: 'El puntaje no confirma ni descarta apendicitis aguda.',
        management: [
          'Observación con reevaluación clínica seriada.',
          'Considerar imagen (ecografía como primera opción) y valoración por cirugía.',
        ],
      };
    }
    return {
      score, max: 10, level: 'high',
      title: 'Riesgo alto de apendicitis',
      detail: 'Con PAS ≥ 7 y sin imágenes, se describe un 4 % de apendicectomías en blanco.',
      management: ['Valoración urgente por cirugía pediátrica.'],
    };
  },
  notes: 'Fuentes: Samuel M., J Pediatr Surg 2002;37:877. Goldman RD et al., J Pediatr 2008;153:278.',
};

/** Escalas del módulo Apendicitis: comparten una sola pestaña con dos apartados. */
export const APPENDICITIS_SCALES: ScaleDef[] = [alvarado, pas];

/* ─────────────── Alerta temprana obstétrica (MEOWS) ─────────────── */
/** Signo vital con puntaje por rangos; vacío o ≤ 0 se considera sin medir. */
const vital = (key: string, label: string, unit: string, step: number, points: (v: number) => number): ScaleItem => ({
  key, label, kind: 'num', unit, step,
  calc: (a) => {
    const v = n(a, key);
    return v === null || v <= 0 ? 0 : points(v);
  },
});

export const MEOWS: ScaleDef = {
  id: 'meows',
  label: 'Alerta temprana (MEOWS)',
  title: 'Escala Obstétrica de Alerta Temprana (MEOWS)',
  subtitle: 'Detección precoz de deterioro en la gestante o puérpera',
  icon: 'fa-triangle-exclamation',
  colorItems: true,
  items: [
    vital('pas', 'Presión arterial sistólica', 'mmHg', 1, (v) => (v < 80 ? 3 : v < 90 ? 2 : v < 140 ? 0 : v < 150 ? 1 : v < 160 ? 2 : 3)),
    vital('pad', 'Presión arterial diastólica', 'mmHg', 1, (v) => (v < 90 ? 0 : v < 100 ? 1 : v < 110 ? 2 : 3)),
    vital('fr', 'Frecuencia respiratoria', '/min', 1, (v) => (v < 10 ? 3 : v < 18 ? 0 : v < 25 ? 1 : v < 30 ? 2 : 3)),
    vital('fc', 'Frecuencia cardíaca', '/min', 1, (v) => (v < 60 ? 3 : v <= 110 ? 0 : v < 150 ? 2 : 3)),
    vital('temp', 'Temperatura', '°C', 0.1, (v) => (v < 34 ? 3 : v <= 35 ? 1 : v < 38 ? 0 : v < 39 ? 1 : 3)),
    {
      key: 'o2', label: 'Oxígeno requerido para saturación > 95 %', kind: 'select',
      options: [
        { value: 0, label: 'Aire ambiente' },
        { value: 1, label: 'FiO₂ 24 a 39 %' },
        { value: 3, label: 'FiO₂ 40 % o más' },
      ],
    },
    {
      key: 'con', label: 'Estado de conciencia', kind: 'select',
      options: [{ value: 0, label: 'Alerta' }, { value: 3, label: 'No alerta' }],
    },
  ],
  interpret(score, a) {
    const max = 21;
    const missing = this.items.filter((it) => it.kind === 'num' && !((n(a, it.key) ?? 0) > 0)).map((it) => it.label.toLowerCase());
    const partial = missing.length ? ` Puntaje parcial, puede ser mayor. Falta: ${missing.join(', ')}.` : '';
    const redFlag = this.items.some((it) => itemScore(it, a) === 3);

    if (score >= 6) {
      return {
        score, max, level: 'high', title: 'Riesgo alto', detail: 'Puntaje de 6 o más.' + partial,
        management: ['Monitoreo continuo de signos vitales.', 'Llamado emergente al equipo con competencias en cuidado crítico obstétrico.'],
      };
    }
    if (score >= 4 || redFlag) {
      return {
        score, max, level: 'mid', title: 'Riesgo intermedio',
        detail: (redFlag ? 'Hay un parámetro con puntaje de 3.' : 'Puntaje de 4 o 5.') + partial,
        management: [
          'Observación cada hora.',
          'Llamado urgente al equipo médico de la paciente y al personal con competencias en emergencia obstétrica (equipo de respuesta rápida).',
        ],
      };
    }
    if (score >= 1) {
      return {
        score, max, level: 'low', title: 'Riesgo bajo', detail: 'Puntaje de 1 a 3.' + partial,
        management: ['Observación cada 4 horas.', 'Llamado a enfermería.'],
      };
    }
    return missing.length
      ? {
          score, max, level: 'none', title: 'Faltan signos vitales', detail: `Falta: ${missing.join(', ')}.`,
          management: ['Completa los signos vitales para obtener el grado de respuesta.'],
        }
      : { score, max, level: 'none', title: 'Sin alerta', detail: 'Todos los parámetros están en rango.', management: ['Observación de rutina.'] };
  },
  notes: 'Según la tabla proporcionada. Una PAS de 90 mmHg se toma como 0 puntos, porque aparece en dos rangos (80-90 y 90-139).',
};

export const SCALES: ScaleDef[] = [curb65, gbs, nihss, timiNste, timiSte, wells, sadPersons];

export function scaleById(id: string): ScaleDef | undefined {
  return [...SCALES, ...APPENDICITIS_SCALES, MEOWS].find((s) => s.id === id);
}

/* ─────────────── Edad gestacional por ecografía ─────────────── */

/** LCN (CRL, mm) → edad gestacional en días (Robinson & Fleming 1975). Válido para 5–84 mm aprox. */
export function gaDaysFromCrl(crlMm: number): number | null {
  if (!(crlMm >= 5 && crlMm <= 84)) return null;
  return 8.052 * Math.sqrt(crlMm) + 23.73;
}

export interface UltrasoundGa {
  /** EG hoy */
  weeks: number;
  days: number;
  /** Fecha probable de parto corregida por ecografía */
  edd: Date;
  /** FUR ecográfica equivalente */
  lmpEquivalent: Date;
  /** EG en la fecha de la ecografía (en días) */
  gaAtScanDays: number;
}

/** Datación por ecografía: se conoce la EG (en días) en la fecha del estudio. */
export function pregnancyByUltrasound(scanDate: Date, gaAtScanDays: number, today: Date = new Date()): UltrasoundGa | null {
  if (isNaN(scanDate.getTime()) || !(gaAtScanDays >= 0) || gaAtScanDays > 300) return null;
  const DAY = 86400000;
  const lmpEquivalent = new Date(scanDate.getTime() - gaAtScanDays * DAY);
  const edd = new Date(lmpEquivalent.getTime() + 280 * DAY);
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diff = Math.round((todayMid.getTime() - lmpEquivalent.getTime()) / DAY);
  if (diff < 0) return null;
  return { weeks: Math.floor(diff / 7), days: diff % 7, edd, lmpEquivalent, gaAtScanDays };
}

/** Criterio de ACOG/AIUM/SMFM para recalcular la fecha por ecografía en lugar de la FUM. */
export function redatingThresholdDays(gaAtScanDays: number): number {
  const w = gaAtScanDays / 7;
  if (w < 9) return 5;
  if (w < 16) return 7;
  if (w < 22) return 10;
  if (w < 28) return 14;
  return 21;
}

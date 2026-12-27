/**
 * Utilidades para texto enriquecido (estilo Word).
 * El contenido nuevo se guarda como HTML simple; el contenido antiguo (texto plano)
 * se convierte al vuelo para que siga viéndose igual.
 */

const ALLOWED_TAGS = new Set([
  'H1', 'H2', 'H3', 'P', 'DIV', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI',
]);

const COLOR_RE = /^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*[\d.]+\s*)?\))$/i;

/** Normaliza un color CSS válido a #rrggbb (o null si no es válido / es transparente). */
function normalizeColor(value: string): string | null {
  const v = value.trim().toLowerCase();
  if (!COLOR_RE.test(v)) return null;
  if (v.startsWith('#')) {
    if (v.length === 4) return '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
    return v.length >= 7 ? v.slice(0, 7) : null;
  }
  const m = (v.match(/[\d.]+/g) ?? []).map(Number);
  if (m.length === 4 && m[3] === 0) return null;
  return '#' + m.slice(0, 3).map(n => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')).join('');
}

const DEFAULT_TEXT_COLORS = new Set(['#000000', '#0f172a', '#1f2937']);

function readStyle(style: string, prop: string): string | null {
  const m = style.match(new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;]+)', 'i'));
  return m ? m[1].trim() : null;
}

const BLOCK_TAGS =new Set(['H1', 'H2', 'H3', 'P', 'DIV', 'UL', 'OL', 'LI']);

export const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function isHtml(value: string): boolean {
  return /<\/?(h[1-3]|p|div|br|b|strong|i|em|u|ul|ol|li|span|font)\b[^>]*>/i.test(value || '');
}

/** Convierte texto plano antiguo a HTML; si ya es HTML lo devuelve igual. */
export function toHtml(value: string | null | undefined): string {
  const v = value || '';
  if (!v.trim()) return '';
  if (isHtml(v)) return v;
  return plainToHtml(v);
}

/** Texto plano a HTML, siempre escapado (aunque contenga algo parecido a etiquetas). */
export function plainToHtml(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map(block => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** Texto plano con saltos de línea (para el portapapeles y validaciones). */
export function toPlainText(value: string | null | undefined): string {
  const v = value || '';
  if (!isHtml(v)) return v.trim();

  const doc = new DOMParser().parseFromString(`<body>${v}</body>`, 'text/html');
  const lines: string[] = [];
  let current = '';

  const flush = () => {
    lines.push(current);
    current = '';
  };

  const walk = (node: Node, listCtx: { ordered: boolean; n: number } | null) => {
    if (node.nodeType === Node.TEXT_NODE) {
      current += node.textContent || '';
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName;

    if (tag === 'BR') {
      flush();
      return;
    }
    if (tag === 'UL' || tag === 'OL') {
      if (current) flush();
      const ctx = { ordered: tag === 'OL', n: 0 };
      el.childNodes.forEach(c => walk(c, ctx));
      return;
    }
    if (tag === 'LI') {
      if (current) flush();
      if (listCtx) {
        listCtx.n++;
        current += listCtx.ordered ? `${listCtx.n}. ` : '• ';
      }
      el.childNodes.forEach(c => walk(c, listCtx));
      flush();
      return;
    }
    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock && current) flush();
    el.childNodes.forEach(c => walk(c, listCtx));
    if (isBlock && current) flush();
  };

  doc.body.childNodes.forEach(c => walk(c, null));
  if (current) flush();

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function hasText(value: string | null | undefined): boolean {
  return toPlainText(value).replace(/ /g, ' ').trim().length > 0;
}

/**
 * Limpia HTML pegado (p. ej. desde Word) dejando solo etiquetas permitidas y sin atributos.
 * También convierte spans con negrita/cursiva/subrayado inline en sus etiquetas equivalentes.
 */
export function sanitizeRichHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const rules = parseStyleRules(doc);

  const clean = (node: Node): Node | DocumentFragment | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'META' || tag === 'LINK' || tag === 'XML') return null;

    const frag = document.createDocumentFragment();
    el.childNodes.forEach(c => {
      const cleaned = clean(c);
      if (cleaned) frag.appendChild(cleaned);
    });

    const isBlock = ['P', 'DIV', 'H1', 'H2', 'H3', 'LI'].includes(tag);
    const style = effectiveStyle(el, rules);

    let out: Node = frag;
    // Google Docs envuelve todo en <b style="font-weight:normal">: esa etiqueta no es negrita real
    const fakeTag =
      ((tag === 'B' || tag === 'STRONG') && /^(normal|lighter|[1-5]00)$/.test(style['font-weight'] ?? '')) ||
      ((tag === 'I' || tag === 'EM') && style['font-style'] === 'normal');
    if (ALLOWED_TAGS.has(tag) && !fakeTag) {
      const mapped = tag === 'STRONG' ? 'B' : tag === 'EM' ? 'I' : tag === 'H1' ? 'H2' : tag;
      const clone = document.createElement(mapped.toLowerCase());
      clone.appendChild(frag);
      out = clone;
    }

    const wrap = (n: Node, t: string): HTMLElement => {
      const w = document.createElement(t);
      w.appendChild(n);
      return w;
    };

    // Tipografía de Word / Google Docs: fuente, tamaño y color
    const family = cleanFontFamily(style['font-family']);
    const size = cleanFontSize(style['font-size']);
    const color = normalizeColor(style['color'] ?? el.getAttribute('color') ?? '');
    const bg = normalizeColor(style['background-color'] ?? style['background'] ?? '');
    const bold = /^(bold|[6-9]00)$/.test(style['font-weight'] ?? '');
    const italic = /italic/.test(style['font-style'] ?? '');
    const underline = /underline/.test(style['text-decoration'] ?? style['text-decoration-line'] ?? '');

    if (out instanceof HTMLElement && isBlock) {
      const align = style['text-align'];
      if (align && ['center', 'right', 'justify'].includes(align)) out.style.textAlign = align;
      if (family) out.style.fontFamily = family;
      if (size) out.style.fontSize = size;
      if (color && !DEFAULT_TEXT_COLORS.has(color)) out.style.color = color;
      // Negrita/cursiva/subrayado de bloque (p. ej. títulos de Word) → se aplican al contenido
      if (bold && !['H1', 'H2', 'H3'].includes(tag)) out.style.fontWeight = '700';
      if (italic) out.style.fontStyle = 'italic';
      if (underline) out.style.textDecoration = 'underline';
    } else if (tag === 'SPAN' || tag === 'FONT') {
      if (family || size || (color && !DEFAULT_TEXT_COLORS.has(color)) || (bg && bg !== '#ffffff')) {
        const w = wrap(out, 'span');
        if (family) w.style.fontFamily = family;
        if (size) w.style.fontSize = size;
        if (color && !DEFAULT_TEXT_COLORS.has(color)) w.style.color = color;
        if (bg && bg !== '#ffffff') w.style.backgroundColor = bg;
        out = w;
      }
      if (bold) out = wrap(out, 'b');
      if (italic) out = wrap(out, 'i');
      if (underline) out = wrap(out, 'u');
    }
    return out;
  };

  const container = document.createElement('div');
  doc.body.childNodes.forEach(c => {
    const cleaned = clean(c);
    if (cleaned) container.appendChild(cleaned);
  });
  return container.innerHTML;
}

type StyleMap = Record<string, string>;

function parseDeclarations(text: string): StyleMap {
  const out: StyleMap = {};
  text.split(';').forEach(d => {
    const i = d.indexOf(':');
    if (i > 0) out[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim().toLowerCase();
  });
  return out;
}

/** Lee las reglas <style> del HTML pegado (Word las usa con clases MsoNormal, MsoTitle, etc.). */
function parseStyleRules(doc: Document): { selector: string; decl: StyleMap }[] {
  const rules: { selector: string; decl: StyleMap }[] = [];
  doc.querySelectorAll('style').forEach(st => {
    const css = (st.textContent || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--|-->/g, '');
    const re = /([^{}@]+)\{([^{}]*)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(css))) {
      const decl = parseDeclarations(m[2]);
      m[1].split(',').forEach(sel => {
        const selector = sel.trim().toLowerCase();
        // Solo selectores simples: tag, .clase, tag.clase
        if (/^[a-z0-9]*(\.[a-z0-9_-]+)?$/.test(selector) && selector) rules.push({ selector, decl });
      });
    }
  });
  return rules;
}

/** Estilo efectivo: reglas por etiqueta < por clase < estilo inline. */
function effectiveStyle(el: HTMLElement, rules: { selector: string; decl: StyleMap }[]): StyleMap {
  const tag = el.tagName.toLowerCase();
  const classes = (el.getAttribute('class') || '').toLowerCase().split(/\s+/).filter(Boolean);
  const merged: StyleMap = {};
  const apply = (pred: (s: string) => boolean) =>
    rules.forEach(r => {
      if (pred(r.selector)) Object.assign(merged, r.decl);
    });
  apply(s => s === tag);
  apply(s => classes.some(c => s === '.' + c));
  apply(s => classes.some(c => s === tag + '.' + c));
  Object.assign(merged, parseDeclarations(el.getAttribute('style') || ''));
  return merged;
}

function cleanFontFamily(value: string | undefined): string | null {
  if (!value) return null;
  const first = value.split(',').slice(0, 3).join(',').replace(/["']/g, '').trim();
  if (!/^[\w\s,.-]+$/.test(first) || /^(inherit|initial|unset)/.test(first)) return null;
  // Se conserva una pila razonable con respaldo genérico
  return `${first.split(',')[0].trim()}, sans-serif`;
}

function cleanFontSize(value: string | undefined): string | null {
  if (!value) return null;
  const m = value.match(/^(\d+(?:\.\d+)?)(pt|px)$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  const px = m[2] === 'pt' ? n * (96 / 72) : n;
  if (px < 8 || px > 48) return null;
  return `${Math.round(px * 10) / 10}px`;
}

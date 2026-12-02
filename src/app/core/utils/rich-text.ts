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

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function isHtml(value: string): boolean {
  return /<\/?(h[1-3]|p|div|br|b|strong|i|em|u|ul|ol|li|span|font)\b[^>]*>/i.test(value || '');
}

/** Convierte texto plano antiguo a HTML; si ya es HTML lo devuelve igual. */
export function toHtml(value: string | null | undefined): string {
  const v = value || '';
  if (!v.trim()) return '';
  if (isHtml(v)) return v;
  return v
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

  const clean = (node: Node): Node | DocumentFragment | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'META' || tag === 'LINK') return null;

    const frag = document.createDocumentFragment();
    el.childNodes.forEach(c => {
      const cleaned = clean(c);
      if (cleaned) frag.appendChild(cleaned);
    });

    let out: Node = frag;
    if (ALLOWED_TAGS.has(tag)) {
      const mapped = tag === 'STRONG' ? 'B' : tag === 'EM' ? 'I' : tag === 'H1' ? 'H2' : tag;
      const clone = document.createElement(mapped.toLowerCase());
      clone.appendChild(frag);
      out = clone;
    }

    // Formato inline que Word / Google Docs / el editor colocan como estilos
    const style = (el.getAttribute('style') || '').toLowerCase();
    if (out instanceof HTMLElement && ['P', 'DIV', 'H1', 'H2', 'H3', 'LI'].includes(tag)) {
      const align = readStyle(style, 'text-align');
      if (align && ['center', 'right', 'justify'].includes(align)) out.style.textAlign = align;
    }
    const wrap = (n: Node, t: string): Node => {
      const w = document.createElement(t);
      w.appendChild(n);
      return w;
    };
    if (tag === 'SPAN' || tag === 'FONT') {
      const color = normalizeColor(readStyle(style, 'color') ?? el.getAttribute('color') ?? '');
      const bg = normalizeColor(readStyle(style, 'background-color') ?? readStyle(style, 'background') ?? '');
      if (color && !DEFAULT_TEXT_COLORS.has(color)) {
        const w = document.createElement('span');
        w.style.color = color;
        w.appendChild(out);
        out = w;
      }
      if (bg && bg !== '#ffffff') {
        const w = document.createElement('span');
        w.style.backgroundColor = bg;
        w.appendChild(out);
        out = w;
      }
      if (/font-weight:\s*(bold|[6-9]00)/.test(style)) out = wrap(out, 'b');
      if (/font-style:\s*italic/.test(style)) out = wrap(out, 'i');
      if (/text-decoration[^;]*underline/.test(style)) out = wrap(out, 'u');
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

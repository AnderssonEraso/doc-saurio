/**
 * Utilidades para texto enriquecido (estilo Word).
 * El contenido nuevo se guarda como HTML simple; el contenido antiguo (texto plano)
 * se convierte al vuelo para que siga viéndose igual.
 */

const ALLOWED_TAGS = new Set([
  'H1', 'H2', 'H3', 'P', 'DIV', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI',
]);

const BLOCK_TAGS = new Set(['H1', 'H2', 'H3', 'P', 'DIV', 'UL', 'OL', 'LI']);

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function isHtml(value: string): boolean {
  return /<\/?(h[1-3]|p|div|br|b|strong|i|em|u|ul|ol|li)\b[^>]*>/i.test(value || '');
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

    // Formato inline que Word coloca como estilos
    const style = (el.getAttribute('style') || '').toLowerCase();
    const wrap = (n: Node, t: string): Node => {
      const w = document.createElement(t);
      w.appendChild(n);
      return w;
    };
    if (tag === 'SPAN' || tag === 'FONT') {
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

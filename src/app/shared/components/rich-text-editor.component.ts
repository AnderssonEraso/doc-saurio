import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  inject,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { escapeHtml, plainToHtml, sanitizeRichHtml, toHtml } from '../../core/utils/rich-text';

@Component({
  selector: 'app-rich-text-editor',
  standalone: true,
  template: `
    <div class="border border-slate-300 rounded-lg bg-white focus-within:ring-2 focus-within:ring-sky-500 focus-within:border-sky-500">
      <!-- Toolbar estilo Word -->
      <div class="flex flex-wrap items-center gap-0.5 px-2 py-1.5 bg-slate-50 border-b border-slate-200">
        <button type="button" class="tb-btn tb-text" title="Título 1" (mousedown)="$event.preventDefault()" (click)="block('h2')">Título 1</button>
        <button type="button" class="tb-btn tb-text" title="Título 2" (mousedown)="$event.preventDefault()" (click)="block('h3')">Título 2</button>
        <button type="button" class="tb-btn tb-text" title="Texto normal" (mousedown)="$event.preventDefault()" (click)="block('p')">Normal</button>
        <span class="w-px h-5 bg-slate-300 mx-1"></span>
        <button type="button" class="tb-btn" title="Negrita (Ctrl+B)" (mousedown)="$event.preventDefault()" (click)="cmd('bold')"><i class="fa-solid fa-bold"></i></button>
        <button type="button" class="tb-btn" title="Cursiva (Ctrl+I)" (mousedown)="$event.preventDefault()" (click)="cmd('italic')"><i class="fa-solid fa-italic"></i></button>
        <button type="button" class="tb-btn" title="Subrayado (Ctrl+U)" (mousedown)="$event.preventDefault()" (click)="cmd('underline')"><i class="fa-solid fa-underline"></i></button>
        <span class="w-px h-5 bg-slate-300 mx-1"></span>
        <!-- Color de texto -->
        <div class="relative">
          <button type="button" class="tb-btn" title="Color de texto" (mousedown)="$event.preventDefault()" (click)="toggle('text')">
            <i class="fa-solid fa-font" [style.color]="lastText"></i><i class="fa-solid fa-caret-down ml-0.5 text-[9px]"></i>
          </button>
          @if (open === 'text') {
            <div class="palette" (mousedown)="$event.preventDefault()">
              @for (c of textColors; track c) {
                <button type="button" class="swatch" [style.background-color]="c" [title]="c" (click)="applyColor('foreColor', c)"></button>
              }
              <button type="button" class="reset" (click)="applyColor('foreColor', '#0f172a')">Automático</button>
            </div>
          }
        </div>
        <!-- Resaltado -->
        <div class="relative">
          <button type="button" class="tb-btn" title="Resaltar texto" (mousedown)="$event.preventDefault()" (click)="toggle('bg')">
            <i class="fa-solid fa-highlighter" [style.color]="lastBg"></i><i class="fa-solid fa-caret-down ml-0.5 text-[9px]"></i>
          </button>
          @if (open === 'bg') {
            <div class="palette" (mousedown)="$event.preventDefault()">
              @for (c of bgColors; track c) {
                <button type="button" class="swatch" [style.background-color]="c" [title]="c" (click)="applyColor('hiliteColor', c)"></button>
              }
              <button type="button" class="reset" (click)="applyColor('hiliteColor', 'transparent')">Sin resaltado</button>
            </div>
          }
        </div>
        <span class="w-px h-5 bg-slate-300 mx-1"></span>
        <button type="button" class="tb-btn" title="Alinear a la izquierda" (mousedown)="$event.preventDefault()" (click)="cmd('justifyLeft')"><i class="fa-solid fa-align-left"></i></button>
        <button type="button" class="tb-btn" title="Centrar" (mousedown)="$event.preventDefault()" (click)="cmd('justifyCenter')"><i class="fa-solid fa-align-center"></i></button>
        <button type="button" class="tb-btn" title="Alinear a la derecha" (mousedown)="$event.preventDefault()" (click)="cmd('justifyRight')"><i class="fa-solid fa-align-right"></i></button>
        <button type="button" class="tb-btn" title="Justificar" (mousedown)="$event.preventDefault()" (click)="cmd('justifyFull')"><i class="fa-solid fa-align-justify"></i></button>
        <span class="w-px h-5 bg-slate-300 mx-1"></span>
        <button type="button" class="tb-btn" title="Viñetas" (mousedown)="$event.preventDefault()" (click)="cmd('insertUnorderedList')"><i class="fa-solid fa-list-ul"></i></button>
        <button type="button" class="tb-btn" title="Lista numerada" (mousedown)="$event.preventDefault()" (click)="cmd('insertOrderedList')"><i class="fa-solid fa-list-ol"></i></button>
        <span class="w-px h-5 bg-slate-300 mx-1"></span>
        <button type="button" class="tb-btn" title="Quitar formato" (mousedown)="$event.preventDefault()" (click)="clearFormat()"><i class="fa-solid fa-eraser"></i></button>
      </div>

      <div
        #editor
        contenteditable="true"
        class="rich-content rich-editor px-3 py-2 text-sm text-slate-800 outline-none overflow-y-auto"
        [style.min-height.px]="minHeight"
        [style.max-height]="maxHeight"
        [attr.data-placeholder]="placeholder"
        (input)="onInput()"
        (blur)="onInput()"
        (paste)="onPaste($event)"
      ></div>
    </div>
  `,
  styles: [`
    .tb-btn {
      min-width: 1.75rem;
      height: 1.75rem;
      padding: 0 0.4rem;
      border-radius: 0.375rem;
      font-size: 0.75rem;
      color: #475569;
      cursor: pointer;
      transition: background-color 0.15s;
    }
    .tb-btn:hover { background-color: #e2e8f0; color: #0f172a; }
    .tb-text { font-weight: 600; }
    .palette {
      position: absolute; top: 2rem; left: 0; z-index: 30; width: 11.5rem;
      display: flex; flex-wrap: wrap; gap: 4px; padding: 8px;
      background: #fff; border: 1px solid #cbd5e1; border-radius: 0.5rem;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.18);
    }
    .swatch { width: 1.25rem; height: 1.25rem; border-radius: 0.25rem; border: 1px solid rgba(15,23,42,.2); cursor: pointer; }
    .swatch:hover { transform: scale(1.15); }
    .reset { width: 100%; margin-top: 2px; padding: 3px; font-size: 0.7rem; color: #475569; border-radius: 0.25rem; cursor: pointer; }
    .reset:hover { background: #f1f5f9; }
    .rich-editor:empty::before {
      content: attr(data-placeholder);
      color: #94a3b8;
      pointer-events: none;
    }
  `],
})
export class RichTextEditorComponent implements AfterViewInit, OnChanges {
  @Input() value = '';
  @Input() placeholder = '';
  @Input() minHeight = 120;
  @Input() maxHeight = '45vh';
  @Output() valueChange = new EventEmitter<string>();

  @ViewChild('editor', { static: true }) editor!: ElementRef<HTMLDivElement>;

  private lastEmitted = '';

  ngAfterViewInit(): void {
    this.render();
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Solo re-render si el valor cambió desde afuera (no por lo que escribe el usuario)
    if (changes['value'] && !changes['value'].firstChange && this.value !== this.lastEmitted) {
      this.render();
    }
  }

  private render(): void {
    this.editor.nativeElement.innerHTML = toHtml(this.value);
    this.lastEmitted = this.value;
  }

  open: 'text' | 'bg' | null = null;
  lastText = '#dc2626';
  lastBg = '#facc15';

  readonly textColors = [
    '#dc2626', '#ea580c', '#d97706', '#16a34a', '#0d9488', '#0284c7',
    '#2563eb', '#7c3aed', '#c026d3', '#e11d48', '#475569', '#000000',
  ];
  readonly bgColors = [
    '#fef08a', '#fde68a', '#fed7aa', '#fecaca', '#fbcfe8', '#e9d5ff',
    '#bfdbfe', '#a5f3fc', '#bbf7d0', '#d9f99d', '#e2e8f0', '#facc15',
  ];

  private host = inject(ElementRef);

  @HostListener('document:mousedown', ['$event'])
  onDocClick(e: Event): void {
    if (this.open && !this.host.nativeElement.contains(e.target as Node)) this.open = null;
  }

  toggle(which: 'text' | 'bg'): void {
    this.open = this.open === which ? null : which;
  }

  applyColor(command: 'foreColor' | 'hiliteColor', color: string): void {
    this.editor.nativeElement.focus();
    document.execCommand('styleWithCSS', false, 'true');
    document.execCommand(command, false, color);
    if (command === 'foreColor' && color !== '#0f172a') this.lastText = color;
    if (command === 'hiliteColor' && color !== 'transparent') this.lastBg = color;
    this.open = null;
    this.onInput();
  }

  cmd(command: string): void {
    this.editor.nativeElement.focus();
    document.execCommand(command, false);
    this.onInput();
  }

  block(tag: 'h2' | 'h3' | 'p'): void {
    this.editor.nativeElement.focus();
    document.execCommand('formatBlock', false, tag);
    this.onInput();
  }

  clearFormat(): void {
    this.editor.nativeElement.focus();
    document.execCommand('removeFormat', false);
    document.execCommand('formatBlock', false, 'p');
    this.onInput();
  }

  onPaste(e: ClipboardEvent): void {
    const html = e.clipboardData?.getData('text/html');
    const text = e.clipboardData?.getData('text/plain') ?? '';
    if (!html && !text) return;

    e.preventDefault();
    const clean = html ? sanitizeRichHtml(html) : text.includes('\n') ? plainToHtml(text) : escapeHtml(text);

    if (!window.getSelection()?.isCollapsed) document.execCommand('delete', false);
    // Un título que quedó vacío no debe convertir en título (negrita) lo que se pega
    if (this.caretInEmptyHeading()) document.execCommand('formatBlock', false, 'p');
    document.execCommand('insertHTML', false, clean);
    this.onInput();
  }

  private caretInEmptyHeading(): boolean {
    const sel = window.getSelection();
    let node = sel?.anchorNode;
    // El cursor puede estar anclado al propio editor en vez de al bloque
    if (sel && node === this.editor.nativeElement) node = node.childNodes[Math.max(0, sel.anchorOffset - 1)];
    const el = node instanceof Element ? node : node?.parentElement;
    const heading = el?.closest('h1, h2, h3');
    return !!heading && this.editor.nativeElement.contains(heading) && !heading.textContent?.trim();
  }

  onInput(): void {
    const html = this.editor.nativeElement.innerHTML;
    const out = html === '<br>' ? '' : html;
    if (out !== this.lastEmitted) {
      this.lastEmitted = out;
      this.valueChange.emit(out);
    }
  }
}

import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { sanitizeRichHtml, toHtml } from '../../core/utils/rich-text';

@Component({
  selector: 'app-rich-text-editor',
  standalone: true,
  template: `
    <div class="border border-slate-300 rounded-lg bg-white focus-within:ring-2 focus-within:ring-sky-500 focus-within:border-sky-500 overflow-hidden">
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
    if (html) {
      e.preventDefault();
      document.execCommand('insertHTML', false, sanitizeRichHtml(html));
      this.onInput();
    }
    // Sin HTML: el navegador pega texto plano por defecto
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

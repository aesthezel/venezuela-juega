/**
 * Utilidades puras para edición asistida de Markdown inline en el editor de bloques del blog.
 * 100% alineadas con la gramática de `@/common/markdown/renderRichText.tsx`:
 *   - **negrita**, *cursiva*, `código`
 *   - [texto](https://url)
 *   - ![alt](url) y ![alt](url){width=..., height=..., align=...}
 *   - [[post:ref]] y [[post:ref|Etiqueta]]
 */

export interface TextSelectionRange {
    start: number;
    end: number;
}

export interface TextEditResult {
    value: string;
    selectionStart: number;
    selectionEnd: number;
}

export type MarkdownInlineAction =
    | 'bold'
    | 'italic'
    | 'code'
    | 'url'
    | 'image'
    | 'post'
    | 'insert-paragraph-below';

export interface InlineImageOptions {
    url: string;
    alt?: string;
    width?: string;
    height?: string;
    align?: 'left' | 'center' | 'right' | '';
}

function clampRange(text: string, range: TextSelectionRange): TextSelectionRange {
    const len = text.length;
    const start = Math.max(0, Math.min(len, range.start));
    const end = Math.max(start, Math.min(len, range.end));
    return { start, end };
}

function isWrappedOutside(text: string, start: number, end: number, delimiter: string): boolean {
    const dLen = delimiter.length;
    if (start < dLen || end + dLen > text.length) return false;
    const before = text.slice(start - dLen, start);
    const after = text.slice(end, end + dLen);
    if (before !== delimiter || after !== delimiter) return false;

    // Evitar confundir cursiva (*) con negrita (**) cuando el texto está envuelto en exactamente **...**
    if (delimiter === '*') {
        const beforeTwo = start >= 2 ? text.slice(start - 2, start) : '';
        const afterTwo = end + 2 <= text.length ? text.slice(end, end + 2) : '';
        const beforeThree = start >= 3 ? text.slice(start - 3, start) : '';
        const afterThree = end + 3 <= text.length ? text.slice(end, end + 3) : '';
        if (beforeTwo === '**' && afterTwo === '**' && !(beforeThree === '***' && afterThree === '***')) {
            return false;
        }
    }
    return true;
}

function isWrappedInside(selected: string, delimiter: string): boolean {
    const dLen = delimiter.length;
    if (selected.length <= dLen * 2) return false;
    if (!selected.startsWith(delimiter) || !selected.endsWith(delimiter)) return false;

    if (delimiter === '*') {
        if (selected.startsWith('**') && selected.endsWith('**') && !(selected.startsWith('***') && selected.endsWith('***'))) {
            return false;
        }
    }
    return true;
}

/**
 * Envuelve la selección con un delimitador inline (**, *, `) o lo remueve si ya está aplicado (toggle).
 */
export function applyInlineWrap(
    text: string,
    rawRange: TextSelectionRange,
    delimiter: string,
    placeholder = 'texto'
): TextEditResult {
    const { start, end } = clampRange(text, rawRange);
    const dLen = delimiter.length;
    const selected = text.slice(start, end);

    // 1. Toggle si los delimitadores están inmediatamente fuera de la selección
    if (selected.length > 0 && isWrappedOutside(text, start, end, delimiter)) {
        const nextValue = text.slice(0, start - dLen) + selected + text.slice(end + dLen);
        return {
            value: nextValue,
            selectionStart: start - dLen,
            selectionEnd: end - dLen,
        };
    }

    // 2. Toggle si el usuario seleccionó incluyendo los delimitadores
    if (selected.length > 0 && isWrappedInside(selected, delimiter)) {
        const inner = selected.slice(dLen, selected.length - dLen);
        const nextValue = text.slice(0, start) + inner + text.slice(end);
        return {
            value: nextValue,
            selectionStart: start,
            selectionEnd: start + inner.length,
        };
    }

    // 3. Sin selección: insertar placeholder seleccionado para sobrescribir rápido
    const content = selected.length > 0 ? selected : placeholder;
    const inserted = `${delimiter}${content}${delimiter}`;
    const nextValue = text.slice(0, start) + inserted + text.slice(end);
    return {
        value: nextValue,
        selectionStart: start + dLen,
        selectionEnd: start + dLen + content.length,
    };
}

/**
 * Inserta un enlace Markdown `[etiqueta](url)`.
 */
export function applyLinkInsert(
    text: string,
    rawRange: TextSelectionRange,
    url: string,
    label?: string
): TextEditResult {
    const { start, end } = clampRange(text, rawRange);
    const selected = text.slice(start, end).trim();
    const cleanUrl = url.trim();
    const cleanLabel = (label?.trim() || selected || cleanUrl || 'enlace').replace(/[\[\]]/g, '');
    const inserted = `[${cleanLabel}](${cleanUrl})`;
    const nextValue = text.slice(0, start) + inserted + text.slice(end);
    const caret = start + inserted.length;
    return {
        value: nextValue,
        selectionStart: caret,
        selectionEnd: caret,
    };
}

/**
 * Inserta una imagen inline compatible con `renderRichText`:
 *   `![alt](url)` o `![alt](url){width=300, align=center}`
 * Nota: `renderRichText` exige `alt` no vacío (`[^\]]+`), por lo que se usa `'imagen'` por defecto.
 */
export function applyInlineImageInsert(
    text: string,
    rawRange: TextSelectionRange,
    options: InlineImageOptions
): TextEditResult {
    const { start, end } = clampRange(text, rawRange);
    const selected = text.slice(start, end).trim();
    const cleanUrl = options.url.trim();
    const cleanAlt = (options.alt?.trim() || selected || 'imagen').replace(/[\[\]]/g, '');

    const attrParts: string[] = [];
    const width = options.width?.trim();
    const height = options.height?.trim();
    const align = options.align?.trim();

    if (width) attrParts.push(`width=${width}`);
    if (height) attrParts.push(`height=${height}`);
    if (align) attrParts.push(`align=${align}`);

    const attrsSuffix = attrParts.length > 0 ? `{${attrParts.join(', ')}}` : '';
    const inserted = `![${cleanAlt}](${cleanUrl})${attrsSuffix}`;
    const nextValue = text.slice(0, start) + inserted + text.slice(end);
    const caret = start + inserted.length;
    return {
        value: nextValue,
        selectionStart: caret,
        selectionEnd: caret,
    };
}

/**
 * Inserta una referencia interna de artículo `[[post:ref]]` o `[[post:ref|Etiqueta]]`.
 */
export function applyPostRefInsert(
    text: string,
    rawRange: TextSelectionRange,
    refKey: string,
    label?: string
): TextEditResult {
    const { start, end } = clampRange(text, rawRange);
    const cleanRef = refKey.trim().replace(/^#/, '');
    const cleanLabel = label?.trim().replace(/[\[\]|]/g, '');
    const inserted = cleanLabel ? `[[post:${cleanRef}|${cleanLabel}]]` : `[[post:${cleanRef}]]`;
    const nextValue = text.slice(0, start) + inserted + text.slice(end);
    const caret = start + inserted.length;
    return {
        value: nextValue,
        selectionStart: caret,
        selectionEnd: caret,
    };
}

/**
 * Detecta atajos de teclado estándar de formato Markdown.
 */
export function detectMarkdownShortcut(e: {
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    altKey: boolean;
}): MarkdownInlineAction | null {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
    const key = e.key.toLowerCase();

    if (!e.shiftKey) {
        if (key === 'b') return 'bold';
        if (key === 'i') return 'italic';
        if (key === 'e' || key === '`') return 'code';
        if (key === 'k') return 'url';
        if (key === 'enter') return 'insert-paragraph-below';
    } else {
        if (key === 'i') return 'image';
        if (key === 'p') return 'post';
    }

    return null;
}

/**
 * Restaura foco y selección en un `<textarea>` o `<input>` después de actualizar su estado en Preact.
 */
export function restoreSelection(
    el: HTMLTextAreaElement | HTMLInputElement | null,
    selectionStart: number,
    selectionEnd: number
): void {
    if (!el) return;
    const apply = () => {
        el.focus();
        try {
            el.setSelectionRange(selectionStart, selectionEnd);
        } catch {
            // Algunos inputs (p.ej. type="url" en ciertos navegadores) no soportan setSelectionRange
        }
    };
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(apply);
    } else {
        setTimeout(apply, 0);
    }
}

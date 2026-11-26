import { describe, it, expect } from 'vitest';
import {
    applyInlineWrap,
    applyLinkInsert,
    applyInlineImageInsert,
    applyPostRefInsert,
    detectMarkdownShortcut,
} from '@/features/blog/utils/markdownEditing';
import { renderRichText } from '@/common/markdown';

describe('Blog markdownEditing utilities', () => {
    it('wraps selected text with bold, italic, and inline code delimiters', () => {
        const bold = applyInlineWrap('Hola mundo indie', { start: 5, end: 10 }, '**', 'negrita');
        expect(bold.value).toBe('Hola **mundo** indie');
        expect(bold.value.slice(bold.selectionStart, bold.selectionEnd)).toBe('mundo');

        const italic = applyInlineWrap('Hola mundo indie', { start: 5, end: 10 }, '*', 'cursiva');
        expect(italic.value).toBe('Hola *mundo* indie');
        expect(italic.value.slice(italic.selectionStart, italic.selectionEnd)).toBe('mundo');

        const code = applyInlineWrap('Usa gsap.to aquí', { start: 4, end: 11 }, '`', 'código');
        expect(code.value).toBe('Usa `gsap.to` aquí');
    });

    it('toggles off formatting when selection is already wrapped outside or inside', () => {
        const unwrappedOutside = applyInlineWrap('Hola **mundo** indie', { start: 7, end: 12 }, '**', 'negrita');
        expect(unwrappedOutside.value).toBe('Hola mundo indie');
        expect(unwrappedOutside.value.slice(unwrappedOutside.selectionStart, unwrappedOutside.selectionEnd)).toBe(
            'mundo'
        );

        const unwrappedInside = applyInlineWrap('Hola **mundo** indie', { start: 5, end: 14 }, '**', 'negrita');
        expect(unwrappedInside.value).toBe('Hola mundo indie');
        expect(unwrappedInside.value.slice(unwrappedInside.selectionStart, unwrappedInside.selectionEnd)).toBe('mundo');
    });

    it('does not confuse bold (**) with italic (*) when applying italic', () => {
        const res = applyInlineWrap('Hola **mundo**', { start: 7, end: 12 }, '*', 'cursiva');
        expect(res.value).toBe('Hola ***mundo***');
    });

    it('inserts placeholder and selects it when selection is collapsed', () => {
        const res = applyInlineWrap('Texto ', { start: 6, end: 6 }, '**', 'negrita');
        expect(res.value).toBe('Texto **negrita**');
        expect(res.value.slice(res.selectionStart, res.selectionEnd)).toBe('negrita');
    });

    it('inserts markdown links using selected text or explicit label', () => {
        const fromSelection = applyLinkInsert('Visita nuestra web hoy', { start: 15, end: 18 }, 'https://vj.dev');
        expect(fromSelection.value).toBe('Visita nuestra [web](https://vj.dev) hoy');

        const withCustomLabel = applyLinkInsert('Ver ', { start: 4, end: 4 }, 'https://vj.dev', 'Catálogo');
        expect(withCustomLabel.value).toBe('Ver [Catálogo](https://vj.dev)');
    });

    it('inserts inline images compatible with renderRichText including custom attributes', () => {
        const res = applyInlineImageInsert('Mira esto: ', { start: 11, end: 11 }, {
            url: 'https://cdn.vj.dev/shot.png',
            alt: '',
            width: '480',
            align: 'center',
        });
        expect(res.value).toBe('Mira esto: ![imagen](https://cdn.vj.dev/shot.png){width=480, align=center}');

        // Verificar que renderRichText lo parsea como VNode <img> y no texto crudo
        const rendered = renderRichText(res.value);
        expect(rendered).toHaveLength(2);
        expect(typeof rendered[1]).toBe('object');
    });

    it('inserts internal blog post references [[post:...]]', () => {
        const withoutLabel = applyPostRefInsert('Lee ', { start: 4, end: 4 }, 'devlog-godot');
        expect(withoutLabel.value).toBe('Lee [[post:devlog-godot]]');

        const withLabel = applyPostRefInsert('Lee ', { start: 4, end: 4 }, 'devlog-godot', 'Nuestro Devlog');
        expect(withLabel.value).toBe('Lee [[post:devlog-godot|Nuestro Devlog]]');
    });

    it('detects standard keyboard shortcuts cleanly', () => {
        const base = { ctrlKey: true, metaKey: false, shiftKey: false, altKey: false };
        expect(detectMarkdownShortcut({ ...base, key: 'b' })).toBe('bold');
        expect(detectMarkdownShortcut({ ...base, key: 'i' })).toBe('italic');
        expect(detectMarkdownShortcut({ ...base, key: 'e' })).toBe('code');
        expect(detectMarkdownShortcut({ ...base, key: 'k' })).toBe('url');
        expect(detectMarkdownShortcut({ ...base, key: 'Enter' })).toBe('insert-paragraph-below');
        expect(detectMarkdownShortcut({ ...base, shiftKey: true, key: 'I' })).toBe('image');
        expect(detectMarkdownShortcut({ ...base, shiftKey: true, key: 'P' })).toBe('post');
        expect(detectMarkdownShortcut({ ...base, ctrlKey: false, key: 'b' })).toBeNull();
    });
});

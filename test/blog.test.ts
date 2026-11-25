import { describe, it, expect } from 'vitest';
import { extractReferencedPostRefs } from '@/common/markdown';
import {
    parseBlogContent,
    serializeBlogContent,
    estimateBlogReadingTime,
    slugifyBlogTitle,
} from '@/features/blog/types';

describe('Blog Markdown & JSON block helpers', () => {
    it('extracts unique referenced post IDs and slugs from [[post:...]] syntax', () => {
        const md =
            'Mira [[post:42|Mi guía]] y también [[post:108]] además de [[post:42]] y [[post:devlog-godot|Devlog]].';
        expect(extractReferencedPostRefs(md)).toEqual(['42', '108', 'devlog-godot']);
    });

    it('serializes and parses versioned JSON paragraph blocks cleanly', () => {
        const doc = {
            version: 1 as const,
            blocks: [
                { id: 'p-1', type: 'paragraph' as const, md: 'Hola **Venezuela Juega** [[post:1]]' },
                { id: 'h-1', type: 'heading' as const, level: 2 as const, md: 'Sección' },
                { id: 'c-1', type: 'code' as const, lang: 'ts', code: 'const x = 1;' },
            ],
        };
        const raw = serializeBlogContent(doc);
        const parsed = parseBlogContent(raw);
        expect(parsed).toEqual(doc);
        expect(estimateBlogReadingTime(parsed)).toBe(1);
    });

    it('falls back gracefully when content_json is plain text', () => {
        const parsed = parseBlogContent('Texto plano legado');
        expect(parsed.version).toBe(1);
        expect(parsed.blocks).toHaveLength(1);
        expect(parsed.blocks[0]).toMatchObject({ type: 'paragraph', md: 'Texto plano legado' });
    });

    it('slugifies titles with accents and punctuation', () => {
        expect(slugifyBlogTitle('¡Creación de Juegos en Venezuela: Guía 2026!')).toBe(
            'creacion-de-juegos-en-venezuela-guia-2026'
        );
    });
});

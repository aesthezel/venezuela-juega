// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/preact';
import {
    renderRichText,
    sanitizeSafeUrl,
    extractToc,
    parseYaml,
    extractFrontmatter,
    parseDate as parseFrontmatterDate,
} from '@/common/markdown';
import { parseReleaseDate } from '@/common/components/layout/header/headerData';
import { parseDate as parseCalendarDate } from '@/pages/CalendarPage';
import { countByYear, ChartsStats } from '@/pages/ChartsPage';
import { parseSchedule } from '@/features/jam/parser/blockParser';
import { parseDocContent } from '@/features/docs/parser';
import { mapStatus, generateSlug, ensureUniqueSlug } from '@/utils/gameUtils';
import { hasFeatureBypassPermission } from '@/spacetimedb/featureBypassRoles';
import { parseBlogContent, estimateBlogReadingTime } from '@/features/blog/types';
import BlogContentRenderer from '@/features/blog/components/BlogContentRenderer';
import { buildCommentTree } from '@/features/blog/hooks/useBlogPostDetails';
import { filterReducer, INITIAL_FILTER_STATE } from '@/features/catalog/hooks/useCatalogFilters';
import JamCountdown from '@/features/jam/components/JamCountdown';
import Highlights from '@/features/catalog/components/Highlights';
import AddGamePage from '@/pages/AddGamePage';
import { GameStatus, type Game } from '@/types';

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => ({
        connection: null,
        isConnected: false,
        identity: null,
        gameStatsMap: {},
        myActivityMap: {},
    }),
}));

const makeGame = (overrides: Partial<Game> = {}): Game => ({
    id: 1,
    uid: 'uid-1',
    slug: 'juego-prueba',
    title: 'Juego Prueba',
    developers: ['Estudio VE'],
    publishers: ['Estudio VE'],
    genre: ['Acción'],
    platform: ['Windows'],
    stores: [],
    releaseDate: '2025-01-01',
    status: GameStatus.RELEASED,
    engine: 'Godot',
    description: 'Descripción de prueba',
    imageUrl: 'https://example.com/cover.png',
    languages: ['Español'],
    links: [],
    ...overrides,
});

describe('Security: XSS URL sanitization', () => {
    it('blocks javascript:, data:, and vbscript: URLs in sanitizeSafeUrl and renderRichText', () => {
        expect(sanitizeSafeUrl('javascript:alert(1)')).toBeNull();
        expect(sanitizeSafeUrl('JAVASCRIPT:alert(1)')).toBeNull();
        expect(sanitizeSafeUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
        expect(sanitizeSafeUrl('vbscript:msgbox(1)')).toBeNull();
        expect(sanitizeSafeUrl('//evil.com/x')).toBeNull();
        expect(sanitizeSafeUrl('https://venezuelajuega.com')).toBe('https://venezuelajuega.com');
        expect(sanitizeSafeUrl('/games')).toBe('/games');

        const { container } = render(
            <div>
                {renderRichText('[Click](javascript:alert(1)) ![Alt](javascript:alert(2)) [Safe](https://example.com)')}
            </div>
        );
        const links = container.querySelectorAll('a');
        expect(links).toHaveLength(1);
        expect(links[0].getAttribute('href')).toBe('https://example.com');
        expect(container.querySelectorAll('img')).toHaveLength(0);
    });

    it('drops unsafe embed and image URLs in BlogContentRenderer', () => {
        const doc = parseBlogContent(
            JSON.stringify({
                version: 1,
                blocks: [
                    { id: '1', type: 'embed', url: 'javascript:alert(1)', title: 'Evil' },
                    { id: '2', type: 'image', url: 'javascript:alert(2)', alt: 'EvilImg' },
                    { id: '3', type: 'embed', url: 'https://www.youtube.com/embed/abc', title: 'Safe' },
                ],
            })
        );
        const { container } = render(
            <BlogContentRenderer document={doc} postsById={{}} postsBySlug={{}} />
        );
        const iframes = container.querySelectorAll('iframe');
        expect(iframes).toHaveLength(1);
        expect(iframes[0].getAttribute('src')).toBe('https://www.youtube.com/embed/abc');
        expect(container.querySelectorAll('img')).toHaveLength(0);
    });

    it('rejects javascript: source links in docs parser', () => {
        const doc = parseDocContent(
            `---\ntitle: Test\n---\n\n:::sources\n- [Bad](javascript:alert(1))\n- [Good](https://example.com)\n:::`,
            'test.md'
        );
        expect(doc.sources).toEqual([{ label: 'Good', url: 'https://example.com' }]);
    });
});

describe('Markdown, YAML, TOC & Jam/Docs parser regressions', () => {
    it('extractToc ignores headings inside fenced code blocks', () => {
        const toc = extractToc('```bash\n## Setup\n```\n\n## Setup');
        expect(toc).toHaveLength(1);
        expect(toc[0].id).toBe('setup');
    });

    it('parseYaml preserves nested properties on list items and quoted colons', () => {
        const parsed = parseYaml(
            'sponsors:\n  - name: Foo\n    logo: https://a.com/x.png\nitems:\n  - "Paso 1: Registro"'
        );
        expect(parsed.sponsors).toEqual([{ name: 'Foo', logo: 'https://a.com/x.png' }]);
        expect(parsed.items).toEqual(['Paso 1: Registro']);
    });

    it('extractFrontmatter handles empty frontmatter and leading BOM', () => {
        const empty = extractFrontmatter('---\n---\n# Title\n\n---\nSection 2');
        expect(empty.attributes).toEqual({});
        expect(empty.body).toContain('# Title');

        const bom = extractFrontmatter('\uFEFF---\ntitle: Hola\n---\nCuerpo');
        expect(bom.attributes.title).toBe('Hola');
        expect(bom.body).toBe('Cuerpo');
    });

    it('parseFrontmatterDate returns null for Invalid Date', () => {
        expect(parseFrontmatterDate(new Date('invalid'))).toBeNull();
    });

    it('parseSchedule does not split words containing "to" like agosto', () => {
        const phases = parseSchedule({
            type: 'schedule',
            attrs: {},
            content: '- [Inicio](2026-08-14 -> 2026-08-23): Registro en agosto',
        });
        expect(phases).toHaveLength(1);
        expect(phases[0].label).toBe('Inicio');
        expect(phases[0].startDate).not.toBeNull();
        expect(phases[0].endDate).not.toBeNull();
    });

    it('parseDocContent guards order against NaN and empty string', () => {
        const invalidOrder = parseDocContent('---\ntitle: A\norder: invalid\n---\nBody', 'a.md');
        const emptyOrder = parseDocContent('---\ntitle: B\norder: ""\n---\nBody', 'b.md');
        expect(invalidOrder.order).toBeUndefined();
        expect(emptyOrder.order).toBeUndefined();
    });
});

describe('Local-safe date parsing (no UTC-4 off-by-one shift)', () => {
    it('parses YYYY, YYYY-MM, and YYYY-MM-DD in local time without shifting backwards', () => {
        const yOnly = parseReleaseDate('2024');
        expect(yOnly?.getFullYear()).toBe(2024);
        expect(yOnly?.getMonth()).toBe(0);
        expect(yOnly?.getDate()).toBe(1);

        const ym = parseReleaseDate('2026-03');
        expect(ym?.getFullYear()).toBe(2026);
        expect(ym?.getMonth()).toBe(2);

        expect(parseReleaseDate('1980')?.getFullYear()).toBe(1980);
        expect(parseCalendarDate('2025-01-01')).toBe('2025-01-01');
        expect(countByYear([makeGame({ releaseDate: '2025-01-01' })])).toEqual({ '2025': 1 });
    });
});

describe('Utilities, RBAC, Blog & Catalog regressions', () => {
    it('trims untrimmed status strings in mapStatus and avoids empty slugs', () => {
        expect(mapStatus(' Publicado ')).toBe(GameStatus.RELEASED);
        const set = new Set<string>();
        const s1 = ensureUniqueSlug(generateSlug('🎮'), set);
        const s2 = ensureUniqueSlug(generateSlug('🎮'), set);
        expect(s1).toBe('juego');
        expect(s2).toBe('juego-1');
    });

    it('hasFeatureBypassPermission is case-insensitive for both Set and Array', () => {
        expect(hasFeatureBypassPermission(['FRONTEND_PREVIEW_DISABLED'])).toBe(true);
        expect(hasFeatureBypassPermission(new Set(['FRONTEND_PREVIEW_DISABLED']))).toBe(true);
    });

    it('ChartsStats excludes "No especificado" from winning Motor Preferido', () => {
        const { getByText } = render(
            <ChartsStats
                games={[
                    makeGame({ id: 1, engine: 'No especificado' }),
                    makeGame({ id: 2, engine: 'No especificado' }),
                    makeGame({ id: 3, engine: 'Godot' }),
                ]}
            />
        );
        expect(getByText('Godot')).toBeTruthy();
    });

    it('parseBlogContent & estimateBlogReadingTime survive malformed blocks', () => {
        const doc = parseBlogContent('{"version":1,"blocks":[{"id":"1","type":"list"},{"id":"2","type":"heading"}]}');
        expect(() => estimateBlogReadingTime(doc)).not.toThrow();
        expect(estimateBlogReadingTime(doc)).toBe(1);
    });

    it('buildCommentTree breaks parent cycles without infinite recursion', () => {
        const base = {
            idBigInt: 1n,
            postId: '10',
            postIdBigInt: 10n,
            authorId: 'abc',
            bodyMd: 'hola',
            referencedPostIds: [],
            isEdited: false,
            createdAt: 1,
            updatedAt: 1,
        };
        const roots = buildCommentTree([
            { ...base, id: '1', parentCommentId: '1', parentCommentIdBigInt: 1n },
            { ...base, id: '2', idBigInt: 2n, parentCommentId: '3', parentCommentIdBigInt: 3n },
            { ...base, id: '3', idBigInt: 3n, parentCommentId: '2', parentCommentIdBigInt: 2n },
        ]);
        expect(roots.length).toBeGreaterThanOrEqual(2);
    });

    it('filterReducer CLEAR_ALL resets searchTerm alongside activeFilters', () => {
        const withSearch = filterReducer(INITIAL_FILTER_STATE, { type: 'SET_SEARCH', payload: 'mario' });
        const cleared = filterReducer(withSearch, { type: 'CLEAR_ALL' });
        expect(cleared.searchTerm).toBe('');
    });
});

describe('UI component edge-case regressions', () => {
    it('JamCountdown renders 0 instead of NaN for invalid targetDate', () => {
        const { container } = render(<JamCountdown targetDate={new Date('invalid')} />);
        expect(container.textContent).not.toContain('NaN');
    });

    it('Highlights clamps carousel index when highlightedGames shrinks', () => {
        const g = (id: number) => makeGame({ id, slug: `g-${id}`, title: `Game ${id}`, isHighlighted: true });
        const { getByLabelText, rerender, container } = render(
            <Highlights games={[g(1), g(2), g(3), g(4)]} onGameClick={() => {}} />
        );
        fireEvent.click(getByLabelText('Ir al juego 4'));
        rerender(<Highlights games={[g(1), g(2)]} onGameClick={() => {}} />);
        const track = container.querySelector('[style*="translateX"]') as HTMLElement;
        expect(track.style.transform).toBe('translateX(-100%)');
    });

    it('AddGamePage binds pressKitUrl properly and preserves commas while typing developers', () => {
        const { container } = render(<AddGamePage onNavigateToCatalog={() => {}} />);
        const presskit = container.querySelector('input[name="pressKitUrl"]') as HTMLInputElement;
        expect(presskit).toBeTruthy();
        fireEvent.input(presskit, { target: { name: 'pressKitUrl', value: 'https://press.ve' } });
        expect(presskit.value).toBe('https://press.ve');

        const devs = container.querySelector('input[name="developers"]') as HTMLInputElement;
        fireEvent.input(devs, { target: { name: 'developers', value: 'Estudio Uno, ' } });
        expect(devs.value).toBe('Estudio Uno, ');
    });
});

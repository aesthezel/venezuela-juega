import { createPortal, memo } from 'preact/compat';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faGamepad,
    faSearch,
    faTimes,
    faTrophy,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { getGameCoverSrc, parseReleaseDate } from './headerData';

interface HeaderSearchProps {
    games: Game[];
    jamGames: Game[];
    onSelectGame: (game: Game) => void;
    onSubmitSearch: (query: string) => void;
    onEnsureJamData?: () => void;
}

type SearchScope = 'all' | 'catalog' | 'jams';

interface SearchMatch {
    game: Game;
    isJam: boolean;
}

const MAX_MODAL_RESULTS = 12;

export const HeaderSearch = memo(({
    games,
    jamGames,
    onSelectGame,
    onSubmitSearch,
    onEnsureJamData,
}: HeaderSearchProps) => {
    const triggerInputRef = useRef<HTMLInputElement | null>(null);
    const mobileBtnRef = useRef<HTMLButtonElement | null>(null);
    const modalInputRef = useRef<HTMLInputElement | null>(null);
    const modalBoxRef = useRef<HTMLDivElement | null>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);
    const suppressNextFocusOpenRef = useRef(false);

    const [query, setQuery] = useState('');
    const [scope, setScope] = useState<SearchScope>('all');
    const [isOpen, setIsOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);

    const normalizedQuery = query.trim().toLowerCase();

    const openModal = useCallback(() => {
        if (!isOpen && typeof document !== 'undefined') {
            const activeElement = document.activeElement as HTMLElement | null;
            if (activeElement === document.body) {
                previousFocusRef.current =
                    [triggerInputRef.current, mobileBtnRef.current].find(
                        (element) => element?.getClientRects().length
                    ) ??
                    triggerInputRef.current ??
                    mobileBtnRef.current;
            } else {
                previousFocusRef.current = activeElement;
            }
        }
        setIsOpen(true);
        if (jamGames.length === 0) onEnsureJamData?.();
    }, [isOpen, jamGames.length, onEnsureJamData]);

    const closeModal = useCallback((restoreFocus = true) => {
        setIsOpen(false);
        setActiveIndex(-1);
        if (restoreFocus) {
            const target = previousFocusRef.current;
            previousFocusRef.current = null;
            if (target && typeof target.focus === 'function') {
                if (target === triggerInputRef.current) {
                    suppressNextFocusOpenRef.current = true;
                }
                window.requestAnimationFrame(() => {
                    target.focus();
                    window.setTimeout(() => {
                        suppressNextFocusOpenRef.current = false;
                    }, 0);
                });
            }
        } else {
            previousFocusRef.current = null;
        }
    }, []);

    // Global Ctrl+K / Cmd+K shortcut to open search modal
    useEffect(() => {
        const handleGlobalKey = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                if (isOpen) {
                    closeModal();
                } else {
                    openModal();
                }
            }
        };
        document.addEventListener('keydown', handleGlobalKey);
        return () => document.removeEventListener('keydown', handleGlobalKey);
    }, [isOpen, openModal, closeModal]);

    // Focus modal input, trap Tab focus, and lock body scroll when modal opens
    useEffect(() => {
        if (!isOpen) return;
        const { overflow } = document.body.style;
        document.body.style.overflow = 'hidden';

        const frame = window.requestAnimationFrame(() => {
            modalInputRef.current?.focus();
        });

        const handleModalKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                closeModal(true);
                return;
            }
            if (event.key === 'Tab' && modalBoxRef.current) {
                const focusables = Array.from(
                    modalBoxRef.current.querySelectorAll<HTMLElement>(
                        'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
                    )
                ).filter((el) => el.getAttribute('aria-hidden') !== 'true');

                if (focusables.length === 0) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                const active = document.activeElement as HTMLElement | null;

                if (!active || !modalBoxRef.current.contains(active)) {
                    event.preventDefault();
                    (event.shiftKey ? last : first).focus();
                    return;
                }
                if (event.shiftKey && active === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && active === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };
        document.addEventListener('keydown', handleModalKeyDown);

        return () => {
            window.cancelAnimationFrame(frame);
            document.removeEventListener('keydown', handleModalKeyDown);
            document.body.style.overflow = overflow;
        };
    }, [isOpen, closeModal]);

    const matches = useMemo<SearchMatch[]>(() => {
        if (normalizedQuery.length < 1) return [];

        const seen = new Set<string>();
        const results: SearchMatch[] = [];

        const tryCollect = (list: Game[], isJam: boolean) => {
            for (const game of list) {
                const key = String(game.slug || game.uid || game.id);
                if (seen.has(key)) continue;

                const title = (game.title || '').toLowerCase();
                const devs = (game.developers || []).join(' ').toLowerCase();
                const genres = (game.genre || []).join(' ').toLowerCase();
                const platforms = (game.platform || []).join(' ').toLowerCase();
                const engine = (game.engine || '').toLowerCase();

                if (
                    title.includes(normalizedQuery) ||
                    devs.includes(normalizedQuery) ||
                    genres.includes(normalizedQuery) ||
                    platforms.includes(normalizedQuery) ||
                    engine.includes(normalizedQuery)
                ) {
                    seen.add(key);
                    results.push({ game, isJam });
                    if (results.length >= MAX_MODAL_RESULTS) return;
                }
            }
        };

        if (scope === 'all' || scope === 'catalog') {
            tryCollect(games, false);
        }
        if ((scope === 'all' || scope === 'jams') && results.length < MAX_MODAL_RESULTS) {
            tryCollect(jamGames, true);
        }

        return results;
    }, [games, jamGames, normalizedQuery, scope]);

    const quickPicks = useMemo<SearchMatch[]>(() => {
        const source = scope === 'jams' ? jamGames : games;
        const isJam = scope === 'jams';
        const highlighted = source.filter((g) => g.isHighlighted && getGameCoverSrc(g));
        const withCovers = source.filter((g) => !g.isHighlighted && getGameCoverSrc(g));
        return [...highlighted, ...withCovers].slice(0, 6).map((game) => ({ game, isJam }));
    }, [games, jamGames, scope]);

    const displayedList = normalizedQuery.length > 0 ? matches : quickPicks;

    useEffect(() => {
        setActiveIndex(-1);
    }, [normalizedQuery, scope]);

    const handleSubmit = useCallback(
        (event?: Event) => {
            event?.preventDefault();
            const trimmed = query.trim();
            if (!trimmed) return;
            closeModal(false);
            onSubmitSearch(trimmed);
        },
        [query, closeModal, onSubmitSearch]
    );

    const handlePickGame = useCallback(
        (game: Game) => {
            closeModal(false);
            setQuery('');
            onSelectGame(game);
        },
        [closeModal, onSelectGame]
    );

    const handleKeyDown = useCallback(
        (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                closeModal();
                return;
            }
            if (event.key === 'ArrowDown') {
                if (displayedList.length === 0) return;
                event.preventDefault();
                setActiveIndex((prev) => (prev + 1) % displayedList.length);
                return;
            }
            if (event.key === 'ArrowUp') {
                if (displayedList.length === 0) return;
                event.preventDefault();
                setActiveIndex((prev) => (prev <= 0 ? displayedList.length - 1 : prev - 1));
                return;
            }
            if (event.key === 'Enter' && activeIndex >= 0 && displayedList[activeIndex]) {
                event.preventDefault();
                handlePickGame(displayedList[activeIndex].game);
            }
        },
        [activeIndex, closeModal, displayedList, handlePickGame]
    );

    const modalNode = isOpen ? (
        <div
            className="fixed inset-0 z-[120] flex items-start justify-center px-4 pt-16 sm:pt-24 pb-8 bg-vj-bg-deep/80 backdrop-blur-md animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label="Buscador de Venezuela Juega"
            data-testid="header-search-modal"
            onClick={(e) => {
                if (e.target === e.currentTarget) closeModal();
            }}
        >
            <div
                ref={modalBoxRef}
                className="w-full max-w-2xl rounded-vj bg-vj-surface border border-vj-border shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[80vh]"
            >
                {/* Modal Search Input Header */}
                <form
                    onSubmit={handleSubmit}
                    className="vj-search-shell flex items-center gap-3 px-4 h-14 border-b border-vj-hairline bg-vj-bg-deep/70 shrink-0"
                >
                    <FontAwesomeIcon
                        icon={faSearch}
                        className="text-base text-vj-yellow shrink-0"
                        aria-hidden="true"
                    />
                    <input
                        ref={modalInputRef}
                        type="search"
                        value={query}
                        onInput={(e) => setQuery((e.currentTarget as HTMLInputElement).value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Buscar videojuegos, estudios, géneros, motores o jams…"
                        aria-label="Buscar en el catálogo y jams"
                        className="w-full bg-transparent text-sm sm:text-base text-vj-text placeholder:text-vj-muted [&::-webkit-search-cancel-button]:hidden"
                    />
                    {query.length > 0 && (
                        <button
                            type="button"
                            onClick={() => {
                                setQuery('');
                                modalInputRef.current?.focus();
                            }}
                            aria-label="Limpiar búsqueda"
                            className="min-h-[36px] min-w-[36px] px-2.5 inline-flex items-center justify-center rounded-vj-sm text-vj-muted hover:text-vj-text hover:bg-vj-surface-2 transition-colors cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faTimes} className="text-xs" aria-hidden="true" />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => closeModal(true)}
                        aria-label="Cerrar buscador"
                        className="min-h-[36px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface text-xs font-black uppercase tracking-wider text-vj-muted hover:text-vj-text hover:border-vj-yellow transition-colors cursor-pointer shrink-0"
                    >
                        ESC
                    </button>
                </form>

                {/* Scope Filter Tabs */}
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-vj-hairline bg-vj-surface shrink-0">
                    <div className="flex items-center gap-2 flex-wrap" role="tablist" aria-label="Filtrar búsqueda">
                        {(
                            [
                                { id: 'all', label: 'Todos' },
                                { id: 'catalog', label: `Catálogo (${games.length})` },
                                { id: 'jams', label: `Game Jams (${jamGames.length})` },
                            ] as const
                        ).map((tab) => {
                            const active = scope === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setScope(tab.id)}
                                    className={`min-h-[36px] px-3 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer ${
                                        active
                                            ? 'bg-vj-yellow text-vj-ink font-black'
                                            : 'bg-vj-bg-deep/50 text-vj-muted hover:text-vj-text border border-vj-hairline'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>

                    {normalizedQuery.length > 0 && (
                        <span className="text-xs text-vj-muted tabular-nums shrink-0">
                            {matches.length} {matches.length === 1 ? 'resultado' : 'resultados'}
                        </span>
                    )}
                </div>

                {/* Results List */}
                <div
                    role="listbox"
                    aria-label="Resultados de búsqueda"
                    data-testid="header-search-results"
                    className="overflow-y-auto custom-scrollbar flex-1 divide-y divide-vj-hairline"
                >
                    {normalizedQuery.length === 0 && (
                        <div className="px-4 py-2 text-xs font-black uppercase tracking-[0.12em] text-vj-muted bg-vj-bg-deep/35">
                            Destacados para explorar
                        </div>
                    )}

                    {displayedList.length > 0 ? (
                        displayedList.map(({ game, isJam }, index) => {
                            const coverSrc = getGameCoverSrc(game);
                            const isActive = index === activeIndex;
                            const year = parseReleaseDate(game.releaseDate)?.getFullYear();
                            const primaryPlatform = game.platform?.[0];

                            return (
                                <button
                                    key={String(game.slug || game.uid || game.id)}
                                    type="button"
                                    role="option"
                                    aria-selected={isActive}
                                    onClick={() => handlePickGame(game)}
                                    onMouseEnter={() => setActiveIndex(index)}
                                    className={`w-full min-h-[44px] px-4 py-3 flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
                                        isActive ? 'bg-vj-surface-2' : 'hover:bg-vj-surface-2/70'
                                    }`}
                                >
                                    <div className="w-16 h-11 rounded-vj-sm overflow-hidden bg-vj-bg-deep border border-vj-hairline shrink-0 flex items-center justify-center">
                                        {coverSrc ? (
                                            <img
                                                src={coverSrc}
                                                alt=""
                                                loading="lazy"
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <FontAwesomeIcon
                                                icon={isJam ? faTrophy : faGamepad}
                                                className="text-sm text-vj-muted"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-bold text-vj-text truncate">
                                                {game.title}
                                            </span>
                                            {isJam && (
                                                <span className="px-1.5 py-0.5 rounded-vj-sm bg-vj-yellow/15 border border-vj-yellow/35 text-vj-yellow text-xs font-black uppercase tracking-wider shrink-0">
                                                    JAM
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-vj-muted truncate mt-0.5">
                                            {game.developers?.[0] || 'Desarrollo venezolano'}
                                            {game.genre?.[0] ? ` · ${game.genre.slice(0, 2).join(', ')}` : ''}
                                        </p>
                                    </div>

                                    <div className="hidden sm:flex flex-col items-end gap-0.5 shrink-0 text-right">
                                        {primaryPlatform && (
                                            <span className="text-xs font-black uppercase tracking-wider text-vj-text-soft">
                                                {primaryPlatform}
                                            </span>
                                        )}
                                        {year && (
                                            <span className="text-xs text-vj-text-dim tabular-nums">
                                                {year}
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })
                    ) : (
                        <div className="px-6 py-10 text-center space-y-1.5">
                            <p className="text-sm font-bold text-vj-text">
                                Sin coincidencias para «{query.trim()}»
                            </p>
                            <p className="text-xs text-vj-muted">
                                Prueba con otro título, estudio, género o busca directamente en el catálogo completo.
                            </p>
                        </div>
                    )}
                </div>

                {/* Modal Footer */}
                <div className="px-4 py-2.5 border-t border-vj-hairline bg-vj-bg-deep/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <span className="hidden sm:inline text-xs text-vj-muted">
                        ↑↓ navegar · Enter seleccionar · Esc cerrar
                    </span>

                    {normalizedQuery.length > 0 ? (
                        <button
                            type="button"
                            onClick={() => handleSubmit()}
                            className="ml-auto min-h-[40px] inline-flex items-center gap-2 px-3.5 py-1.5 rounded-vj-sm bg-vj-yellow hover:brightness-105 text-vj-ink text-xs font-black uppercase tracking-[0.04em] transition-all cursor-pointer"
                        >
                            <span>Ver todos en el catálogo</span>
                            <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                        </button>
                    ) : (
                        <span className="ml-auto text-xs text-vj-muted">
                            {games.length + jamGames.length} títulos indexados
                        </span>
                    )}
                </div>
            </div>
        </div>
    ) : null;

    return (
        <>
            {/* Prominent Desktop Search Bar in Header */}
            <div className="hidden md:block flex-1 max-w-md xl:max-w-lg mx-1 lg:mx-3">
                <form
                    role="search"
                    aria-label="Buscar en Venezuela Juega"
                    onSubmit={handleSubmit}
                    onClick={openModal}
                    className="vj-search-shell group flex items-center h-11 px-3.5 gap-2.5 rounded-vj-sm bg-vj-bg-deep/95 hover:bg-vj-bg-deep border border-vj-border hover:border-vj-yellow/75 focus-within:border-vj-yellow shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] transition-all cursor-text"
                >
                    <FontAwesomeIcon
                        icon={faSearch}
                        className="text-sm text-vj-yellow/90 shrink-0"
                        aria-hidden="true"
                    />
                    <input
                        ref={triggerInputRef}
                        type="search"
                        value={query}
                        onInput={(e) => {
                            setQuery((e.currentTarget as HTMLInputElement).value);
                            openModal();
                        }}
                        onFocus={() => {
                            if (suppressNextFocusOpenRef.current) {
                                suppressNextFocusOpenRef.current = false;
                                return;
                            }
                            openModal();
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder="Buscar juegos, estudios, jams…"
                        aria-label="Buscar juegos, estudios o jams"
                        aria-haspopup="dialog"
                        data-testid="header-search-input"
                        className="w-full bg-transparent text-[13px] font-medium text-vj-text placeholder:text-vj-muted [&::-webkit-search-cancel-button]:hidden"
                    />
                    <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-vj-sm border border-vj-border bg-vj-surface text-xs font-black text-vj-muted shrink-0">
                        Ctrl K
                    </kbd>
                </form>
            </div>

            {/* Compact Mobile Search Button */}
            <button
                ref={mobileBtnRef}
                type="button"
                onClick={openModal}
                aria-label="Abrir buscador"
                className="md:hidden w-11 h-11 flex items-center justify-center rounded-vj-sm bg-vj-bg-deep border border-vj-border hover:border-vj-yellow text-vj-yellow transition-colors cursor-pointer shrink-0"
            >
                <FontAwesomeIcon icon={faSearch} className="text-sm" aria-hidden="true" />
            </button>

            {modalNode && typeof document !== 'undefined'
                ? createPortal(modalNode, document.body)
                : modalNode}
        </>
    );
});

export default HeaderSearch;

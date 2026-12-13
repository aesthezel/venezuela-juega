import { useState, useEffect, useRef, useMemo, useCallback, useId } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faChevronDown,
    faClockRotateLeft,
    faSearch,
    faWandMagicSparkles,
    faTimes,
    faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import { route } from 'preact-router';
import { Game } from '@/types';
import { useDebounce } from '@/hooks';
import { CoverImage } from '@/components/index.ts';
import {
    buildGameSearchIndex,
    clearRecentSearches,
    DEFAULT_RECENT_SEARCHES_KEY,
    GameSearchMatch,
    getHighlightSegments,
    loadRecentSearches,
    removeRecentSearch,
    saveRecentSearch,
    searchIndexedGames,
    SearchMatchField,
} from '@/utils';

interface SearchBarProps {
    searchTerm: string;
    onSearchChange: (term: string) => void;
    games: Game[];
    onSelectGame?: (game: Game) => void;
    renderSuggestionSubtitle?: (game: Game) => any;
    recentStorageKey?: string;
    placeholder?: string;
    ariaLabel?: string;
}

const MAX_DROPDOWN_SUGGESTIONS = 8;

const MATCH_FIELD_LABELS: Record<Exclude<SearchMatchField, 'title'>, string> = {
    developer: 'Estudio',
    genre: 'Género',
    engine: 'Motor',
    publisher: 'Editor',
    description: 'Descripción',
    fuzzy: 'Similar',
};

const renderHighlightedText = (text: string, query: string) => {
    const segments = getHighlightSegments(text, query);
    if (segments.length <= 1 && !segments[0]?.highlighted) {
        return text;
    }

    return segments.map((segment, index) =>
        segment.highlighted ? (
            <mark key={index} className="bg-vj-yellow text-vj-ink px-0.5 rounded-vj-sm font-black">
                {segment.text}
            </mark>
        ) : (
            <span key={index}>{segment.text}</span>
        )
    );
};

const SearchBar = ({
    searchTerm,
    onSearchChange,
    games,
    onSelectGame,
    renderSuggestionSubtitle,
    recentStorageKey = DEFAULT_RECENT_SEARCHES_KEY,
    placeholder = 'Buscar por título, estudio, género o motor...',
    ariaLabel = 'Buscar juegos por título, estudio, género o motor',
}: SearchBarProps) => {
    const uniqueId = useId();
    const listboxId = `${uniqueId}-suggestions`;
    const recentPanelId = `${uniqueId}-recent-panel`;
    const hintId = `${uniqueId}-hint`;

    const [showSuggestions, setShowSuggestions] = useState(false);
    const [activeSuggestion, setActiveSuggestion] = useState(-1);
    const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm);
    const [recentSearches, setRecentSearches] = useState<string[]>(() =>
        loadRecentSearches(recentStorageKey)
    );
    const [isRecentOpen, setIsRecentOpen] = useState(false);
    const [liveAnnouncement, setLiveAnnouncement] = useState('');

    const containerRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const skipNextDebounceRef = useRef(false);

    const debouncedLocalTerm = useDebounce(localSearchTerm, 120);
    const debouncedGlobalTerm = useDebounce(localSearchTerm, 260);

    // Sync external searchTerm changes (e.g. URL init or "Limpiar filtros")
    useEffect(() => {
        const isFocused = document.activeElement === searchRef.current;
        if (!isFocused && searchTerm !== localSearchTerm) {
            setLocalSearchTerm(searchTerm);
        }
    }, [searchTerm]);

    // Sync debounced term to parent catalog filter
    useEffect(() => {
        if (skipNextDebounceRef.current) {
            if (debouncedGlobalTerm === '') {
                skipNextDebounceRef.current = false;
            }
            return;
        }
        if (debouncedGlobalTerm !== searchTerm) {
            onSearchChange(debouncedGlobalTerm);
        }
    }, [debouncedGlobalTerm, onSearchChange, searchTerm]);

    // Reload recent searches if storage key changes
    useEffect(() => {
        setRecentSearches(loadRecentSearches(recentStorageKey));
    }, [recentStorageKey]);

    const searchIndex = useMemo(() => buildGameSearchIndex(games), [games]);

    const { suggestions, totalMatches, allAreFuzzy } = useMemo(() => {
        const trimmed = debouncedLocalTerm.trim();
        if (trimmed.length < 2) {
            return {
                suggestions: [] as GameSearchMatch[],
                totalMatches: 0,
                allAreFuzzy: false,
            };
        }

        const allMatches = searchIndexedGames(searchIndex, trimmed, {
            includeDescription: true,
            allowFuzzy: true,
        });

        const top = allMatches.slice(0, MAX_DROPDOWN_SUGGESTIONS);
        const onlyFuzzy = top.length > 0 && top.every((m) => m.isFuzzy);

        return {
            suggestions: top,
            totalMatches: allMatches.length,
            allAreFuzzy: onlyFuzzy,
        };
    }, [debouncedLocalTerm, searchIndex]);

    // Open/close dropdown and update polite screen-reader announcement
    useEffect(() => {
        const trimmed = debouncedLocalTerm.trim();
        const isFocused = document.activeElement === searchRef.current;
        const shouldShow = trimmed.length >= 2 && isFocused;

        setShowSuggestions(shouldShow);
        setActiveSuggestion(-1);

        if (trimmed.length >= 2) {
            setIsRecentOpen(false);
            if (totalMatches === 0) {
                setLiveAnnouncement(`No se encontraron juegos para ${trimmed}`);
            } else if (allAreFuzzy) {
                setLiveAnnouncement(
                    `Sin coincidencias exactas para ${trimmed}. ${totalMatches} ${
                        totalMatches === 1 ? 'resultado similar' : 'resultados similares'
                    }`
                );
            } else {
                setLiveAnnouncement(
                    `${totalMatches} ${totalMatches === 1 ? 'juego encontrado' : 'juegos encontrados'} para ${trimmed}`
                );
            }
        } else {
            setLiveAnnouncement('');
        }
    }, [debouncedLocalTerm, totalMatches, allAreFuzzy]);

    // Scroll active keyboard option into view
    useEffect(() => {
        if (activeSuggestion < 0) return;
        const optionEl = document.getElementById(`${listboxId}-option-${activeSuggestion}`);
        optionEl?.scrollIntoView?.({ block: 'nearest' });
    }, [activeSuggestion, listboxId]);

    // Close dropdown or recent accordion on click outside
    useEffect(() => {
        if (!showSuggestions && !isRecentOpen) return;

        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node;
            if (containerRef.current && !containerRef.current.contains(target)) {
                setShowSuggestions(false);
                setActiveSuggestion(-1);
                setIsRecentOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showSuggestions, isRecentOpen]);

    const persistRecent = useCallback(
        (term: string) => {
            const trimmed = term.trim();
            if (trimmed.length < 2) return;
            setRecentSearches(saveRecentSearch(trimmed, recentStorageKey));
        },
        [recentStorageKey]
    );

    const handleInputChange = useCallback(
        (e: Event) => {
            const target = e.target as HTMLInputElement;
            const value = target.value;
            setLocalSearchTerm(value);
            if (value.trim().length >= 2) {
                setIsRecentOpen(false);
            }
            if (value === '') {
                skipNextDebounceRef.current = true;
                onSearchChange('');
                setShowSuggestions(false);
                setActiveSuggestion(-1);
            } else {
                skipNextDebounceRef.current = false;
            }
        },
        [onSearchChange]
    );

    const navigateToGame = useCallback(
        (game: Game) => {
            if (onSelectGame) {
                onSelectGame(game);
            } else {
                route(`/game/${game.slug}`);
            }
        },
        [onSelectGame]
    );

    const selectSuggestion = useCallback(
        (game: Game) => {
            if (localSearchTerm.trim().length >= 2) {
                persistRecent(localSearchTerm);
            }
            navigateToGame(game);
            skipNextDebounceRef.current = true;
            setLocalSearchTerm('');
            onSearchChange('');
            setShowSuggestions(false);
            setActiveSuggestion(-1);
        },
        [localSearchTerm, navigateToGame, onSearchChange, persistRecent]
    );

    const commitSearchToCatalog = useCallback(
        (termOverride?: string) => {
            const value = (termOverride ?? localSearchTerm).trim();
            skipNextDebounceRef.current = false;
            setLocalSearchTerm(value);
            onSearchChange(value);
            if (value.length >= 2) {
                persistRecent(value);
            }
            setShowSuggestions(false);
            setActiveSuggestion(-1);
            setIsRecentOpen(false);
        },
        [localSearchTerm, onSearchChange, persistRecent]
    );

    const clearSearch = useCallback(
        (e?: MouseEvent) => {
            e?.preventDefault();
            skipNextDebounceRef.current = true;
            setLocalSearchTerm('');
            onSearchChange('');
            setShowSuggestions(false);
            setActiveSuggestion(-1);
            setLiveAnnouncement('Búsqueda limpiada');
            searchRef.current?.focus();
        },
        [onSearchChange]
    );

    const handleRemoveRecent = useCallback(
        (term: string) => {
            const updated = removeRecentSearch(term, recentStorageKey);
            setRecentSearches(updated);
            if (updated.length === 0) {
                setIsRecentOpen(false);
            }
            setLiveAnnouncement(`Búsqueda reciente ${term} eliminada`);
        },
        [recentStorageKey]
    );

    const handleClearRecent = useCallback(() => {
        setRecentSearches(clearRecentSearches(recentStorageKey));
        setIsRecentOpen(false);
        setLiveAnnouncement('Historial de búsquedas recientes borrado');
    }, [recentStorageKey]);

    const handleKeyDown = useCallback(
        (e: KeyboardEvent) => {
            switch (e.key) {
                case 'ArrowDown':
                    if (!showSuggestions || suggestions.length === 0) return;
                    e.preventDefault();
                    setActiveSuggestion((prev) =>
                        prev < suggestions.length - 1 ? prev + 1 : 0
                    );
                    break;

                case 'ArrowUp':
                    if (!showSuggestions || suggestions.length === 0) return;
                    e.preventDefault();
                    setActiveSuggestion((prev) =>
                        prev > 0 ? prev - 1 : suggestions.length - 1
                    );
                    break;

                case 'Home':
                    if (!showSuggestions || suggestions.length === 0) return;
                    e.preventDefault();
                    setActiveSuggestion(0);
                    break;

                case 'End':
                    if (!showSuggestions || suggestions.length === 0) return;
                    e.preventDefault();
                    setActiveSuggestion(suggestions.length - 1);
                    break;

                case 'Enter':
                    e.preventDefault();
                    if (showSuggestions && activeSuggestion >= 0 && suggestions[activeSuggestion]) {
                        selectSuggestion(suggestions[activeSuggestion].game);
                    } else {
                        commitSearchToCatalog();
                    }
                    break;

                case 'Escape':
                    if (showSuggestions) {
                        e.preventDefault();
                        setShowSuggestions(false);
                        setActiveSuggestion(-1);
                    } else if (isRecentOpen) {
                        e.preventDefault();
                        setIsRecentOpen(false);
                    } else if (localSearchTerm) {
                        e.preventDefault();
                        clearSearch();
                    }
                    break;
            }
        },
        [
            showSuggestions,
            suggestions,
            activeSuggestion,
            selectSuggestion,
            commitSearchToCatalog,
            isRecentOpen,
            localSearchTerm,
            clearSearch,
        ]
    );

    const handleFocus = useCallback(() => {
        if (localSearchTerm.trim().length >= 2) {
            setShowSuggestions(true);
            setIsRecentOpen(false);
        }
    }, [localSearchTerm]);

    const isSuggestionsOpen = showSuggestions && debouncedLocalTerm.trim().length >= 2;
    const activeDescendantId =
        isSuggestionsOpen && activeSuggestion >= 0
            ? `${listboxId}-option-${activeSuggestion}`
            : undefined;

    return (
        <div ref={containerRef} role="search" aria-label="Buscador de videojuegos" className="relative">
            <div className="vj-search-shell relative bg-vj-surface-2 border border-vj-border rounded-vj-sm flex items-center focus-within:border-vj-cyan transition-colors">
                <FontAwesomeIcon
                    icon={faSearch}
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-vj-muted text-sm pointer-events-none"
                />
                <input
                    ref={searchRef}
                    type="search"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={isSuggestionsOpen}
                    aria-controls={listboxId}
                    aria-activedescendant={activeDescendantId}
                    aria-describedby={hintId}
                    placeholder={placeholder}
                    aria-label={ariaLabel}
                    value={localSearchTerm}
                    onInput={handleInputChange}
                    onKeyDown={handleKeyDown}
                    onFocus={handleFocus}
                    className="w-full min-h-[44px] bg-transparent pl-10 pr-12 text-sm text-vj-text placeholder:text-vj-muted scroll-mt-24"
                    autoComplete="off"
                    spellcheck={false}
                />
                <span id={hintId} className="sr-only">
                    La búsqueda ignora acentos y mayúsculas. Usa las flechas para navegar sugerencias o presiona Enter para filtrar el catálogo.
                </span>

                {localSearchTerm && (
                    <button
                        onClick={(e) => clearSearch(e as any)}
                        type="button"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 vj-hit-44 rounded-vj-sm text-vj-muted hover:text-vj-text hover:bg-vj-surface flex items-center justify-center z-30 transition-colors cursor-pointer"
                        aria-label="Limpiar búsqueda"
                    >
                        <FontAwesomeIcon icon={faTimes} aria-hidden="true" />
                    </button>
                )}
            </div>

            {/* Screen-reader live region for dynamic search updates */}
            <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                {liveAnnouncement}
            </div>

            {/* Collapsible Recent Searches Accordion (collapsed by default to avoid distracting focused search) */}
            {recentSearches.length > 0 && !isSuggestionsOpen && (
                <div className="mt-2">
                    <button
                        type="button"
                        aria-expanded={isRecentOpen}
                        aria-controls={recentPanelId}
                        onClick={() => setIsRecentOpen((prev) => !prev)}
                        className="inline-flex items-center gap-2 min-h-[32px] px-2.5 py-1 rounded-vj-sm text-xs font-semibold text-vj-text-soft hover:text-vj-text hover:bg-vj-surface-2 border border-transparent hover:border-vj-border/70 transition-colors cursor-pointer"
                    >
                        <FontAwesomeIcon
                            icon={faClockRotateLeft}
                            className="text-vj-cyan text-xs"
                            aria-hidden="true"
                        />
                        <span>Búsquedas recientes ({recentSearches.length})</span>
                        <FontAwesomeIcon
                            icon={faChevronDown}
                            className={`text-xs text-vj-muted transition-transform motion-reduce:transition-none ${
                                isRecentOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                        />
                    </button>

                    {isRecentOpen && (
                        <div
                            id={recentPanelId}
                            role="region"
                            aria-label="Historial de búsquedas recientes"
                            className="mt-2 p-3 rounded-vj-sm bg-vj-surface border border-vj-border/80 shadow-lg"
                        >
                            <div className="flex items-center justify-between gap-2 mb-2.5">
                                <span className="text-xs font-bold uppercase tracking-wider text-vj-muted">
                                    Recientes
                                </span>
                                <button
                                    type="button"
                                    onClick={handleClearRecent}
                                    className="inline-flex items-center gap-1.5 min-h-[32px] px-2 rounded-vj-sm text-xs font-semibold text-vj-muted hover:text-vj-red hover:bg-vj-surface-2 transition-colors cursor-pointer"
                                    aria-label="Limpiar todo el historial de búsquedas recientes"
                                >
                                    <FontAwesomeIcon icon={faTrashCan} className="text-xs" aria-hidden="true" />
                                    <span>Limpiar historial</span>
                                </button>
                            </div>

                            <ul className="flex flex-wrap gap-2" aria-label="Términos buscados recientemente">
                                {recentSearches.map((term) => (
                                    <li
                                        key={term}
                                        className="inline-flex items-center rounded-vj-sm bg-vj-surface-2 border border-vj-border/80 overflow-hidden"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => commitSearchToCatalog(term)}
                                            className="min-h-[36px] pl-3 pr-2 text-xs font-semibold text-vj-text hover:text-vj-yellow hover:bg-vj-surface transition-colors cursor-pointer"
                                            aria-label={`Buscar nuevamente "${term}"`}
                                        >
                                            {term}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveRecent(term)}
                                            className="min-h-[36px] min-w-[32px] px-2 text-xs text-vj-muted hover:text-vj-red hover:bg-vj-surface border-l border-vj-border/60 flex items-center justify-center transition-colors cursor-pointer"
                                            aria-label={`Eliminar "${term}" de búsquedas recientes`}
                                        >
                                            <FontAwesomeIcon icon={faTimes} aria-hidden="true" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}

            {/* Predictions Dropdown */}
            {isSuggestionsOpen && (
                <div
                    className="absolute top-full left-0 right-0 mt-2 bg-vj-surface/98 backdrop-blur-xl border border-vj-border rounded-vj shadow-2xl z-50 max-h-[380px] md:max-h-[540px] overflow-y-auto p-2"
                >
                    {suggestions.length === 0 ? (
                        <div className="py-5 px-4 text-center space-y-3">
                            <p className="text-sm font-semibold text-vj-text">
                                Sin coincidencias para «{debouncedLocalTerm.trim()}»
                            </p>
                            <p className="text-xs text-vj-text-soft">
                                Prueba con otras palabras, el nombre del estudio, un género o el motor gráfico.
                            </p>
                            <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => clearSearch()}
                                className="inline-flex items-center gap-2 min-h-[36px] px-3.5 rounded-vj-sm bg-vj-surface-2 hover:border-vj-yellow border border-vj-border text-xs font-bold text-vj-text transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faTimes} aria-hidden="true" />
                                <span>Limpiar búsqueda</span>
                            </button>
                        </div>
                    ) : (
                        <>
                            {allAreFuzzy && (
                                <div className="flex items-center gap-2 px-3 py-1.5 mb-1 rounded-vj-sm bg-vj-surface-2/80 border border-vj-border/60 text-xs font-semibold text-vj-cyan">
                                    <FontAwesomeIcon icon={faWandMagicSparkles} aria-hidden="true" />
                                    <span>Sin coincidencia exacta · ¿Quisiste decir alguno de estos?</span>
                                </div>
                            )}

                            <ul
                                id={listboxId}
                                role="listbox"
                                aria-label="Sugerencias de videojuegos"
                                className="space-y-1"
                            >
                                {suggestions.map((match, index) => {
                                    const { game, matchField, matchLabel } = match;
                                    const matchBadge =
                                        matchField !== 'title' ? MATCH_FIELD_LABELS[matchField] : null;

                                    return (
                                        <li key={`${game.id}-${index}`} role="presentation">
                                            <button
                                                type="button"
                                                role="option"
                                                id={`${listboxId}-option-${index}`}
                                                aria-selected={index === activeSuggestion}
                                                onMouseDown={(e) => {
                                                    e.preventDefault();
                                                    selectSuggestion(game);
                                                }}
                                                onClick={() => selectSuggestion(game)}
                                                className={`w-full text-left py-2.5 px-3 flex items-center justify-between gap-4 border rounded-vj-sm group transition-colors cursor-pointer ${
                                                    index === activeSuggestion
                                                        ? 'bg-vj-surface-2 border-vj-cyan'
                                                        : 'border-transparent hover:bg-vj-surface-2/80'
                                                }`}
                                            >
                                                <div className="flex items-center gap-4 flex-1 min-w-0">
                                                    <div className="relative flex-shrink-0 w-24 h-14 overflow-hidden rounded-vj-sm border border-vj-border group-hover:border-vj-cyan/60 transition-colors shadow-lg">
                                                        <CoverImage
                                                            src={game.imageCover || game.imageUrl}
                                                            alt=""
                                                            className="w-full h-full object-cover"
                                                            imgClassName="w-full h-full object-cover transform transition-transform duration-500 motion-reduce:transition-none group-hover:scale-110"
                                                        />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2 min-w-0 mb-0.5">
                                                            <span className="text-vj-text font-bold truncate text-base group-hover:text-vj-yellow transition-colors">
                                                                {renderHighlightedText(game.title, debouncedLocalTerm)}
                                                            </span>
                                                            {matchBadge && (
                                                                <span className="shrink-0 inline-flex items-center rounded-vj-sm bg-vj-surface-2 border border-vj-border px-1.5 py-0.5 text-xs font-bold text-vj-cyan">
                                                                    {matchLabel ? `${matchBadge}: ${matchLabel}` : matchBadge}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-vj-text-soft text-xs truncate font-medium">
                                                            {renderSuggestionSubtitle
                                                                ? renderSuggestionSubtitle(game)
                                                                : renderHighlightedText(
                                                                      game.developers.join(', '),
                                                                      debouncedLocalTerm
                                                                  )}
                                                        </div>
                                                    </div>
                                                </div>

                                                {game.genre.length > 0 && (
                                                    <div className="hidden sm:flex flex-wrap justify-end gap-1.5 ml-4 max-w-[170px]">
                                                        {game.genre.slice(0, 2).map((genre) => (
                                                            <span
                                                                key={genre}
                                                                className="inline-flex items-center rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-cyan whitespace-nowrap text-xs font-bold uppercase tracking-wider px-2 py-0.5"
                                                            >
                                                                {genre}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>

                            <div className="mt-2 pt-2 border-t border-vj-border/60 flex items-center justify-between gap-2 px-1">
                                <span className="text-xs text-vj-muted">
                                    {totalMatches > suggestions.length
                                        ? `Mostrando ${suggestions.length} de ${totalMatches} coincidencias`
                                        : `${totalMatches} ${totalMatches === 1 ? 'coincidencia' : 'coincidencias'}`}
                                </span>
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => commitSearchToCatalog()}
                                    className="min-h-[36px] px-3 rounded-vj-sm bg-vj-surface-2 hover:border-vj-yellow border border-vj-border text-xs font-bold text-vj-yellow transition-colors cursor-pointer"
                                >
                                    Ver resultados en el catálogo (Enter)
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

export default SearchBar;

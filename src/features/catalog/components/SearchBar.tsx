import { useState, useEffect, useRef, useMemo, useCallback } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSearch, faTimes } from '@fortawesome/free-solid-svg-icons';
import { route } from 'preact-router';
import { Game } from '@/types';
import { useDebounce } from '@/hooks';
import { CoverImage } from "@/components/index.ts";

interface SearchBarProps {
    searchTerm: string;
    onSearchChange: (term: string) => void;
    games: Game[];
    onSelectGame?: (game: Game) => void;
    renderSuggestionSubtitle?: (game: Game) => any;
}

const SearchBar = ({ searchTerm, onSearchChange, games, onSelectGame, renderSuggestionSubtitle }: SearchBarProps) => {
    const [suggestions, setSuggestions] = useState<Game[]>([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [activeSuggestion, setActiveSuggestion] = useState(-1);
    const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm);

    const searchRef = useRef<HTMLInputElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const skipNextDebounceRef = useRef(false);

    const debouncedLocalTerm = useDebounce(localSearchTerm, 150);
    const debouncedGlobalTerm = useDebounce(localSearchTerm, 300);

    useEffect(() => {
        const isFocused = document.activeElement === searchRef.current;
        if (!isFocused && searchTerm !== localSearchTerm) {
            setLocalSearchTerm(searchTerm);
        }
    }, [searchTerm]);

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
    }, [debouncedGlobalTerm, onSearchChange]);

    const searchIndex = useMemo(() => {
        return games.map(game => ({
            ...game,
            searchText: `${game.title} ${game.developers.join(' ')}`.toLowerCase(),
        }));
    }, [games]);

    const filteredSuggestions = useMemo(() => {
        if (debouncedLocalTerm.length < 2) return [];
        const searchLower = debouncedLocalTerm.toLowerCase();
        const results: Game[] = [];

        for (let i = 0; i < searchIndex.length && results.length < 10; i++) {
            const game = searchIndex[i];
            if (game.searchText.includes(searchLower)) {
                results.push(game);
            }
        }
        return results;
    }, [debouncedLocalTerm, searchIndex]);

    useEffect(() => {
        const shouldShow =
            filteredSuggestions.length > 0 &&
            debouncedLocalTerm.length >= 2 &&
            document.activeElement === searchRef.current;

        setSuggestions(filteredSuggestions);
        setShowSuggestions(shouldShow);

        if (!shouldShow) {
            setActiveSuggestion(-1);
        }
    }, [filteredSuggestions, debouncedLocalTerm]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node;
            if (
                searchRef.current && !searchRef.current.contains(target) &&
                dropdownRef.current && !dropdownRef.current.contains(target)
            ) {
                setShowSuggestions(false);
                setActiveSuggestion(-1);
            }
        };

        if (showSuggestions) {
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }
    }, [showSuggestions]);

    const handleInputChange = useCallback((e: Event) => {
        const target = e.target as HTMLInputElement;
        const value = target.value;
        setLocalSearchTerm(value);
        if (value === '') {
            skipNextDebounceRef.current = true;
            onSearchChange('');
        } else {
            skipNextDebounceRef.current = false;
        }
    }, [onSearchChange]);

    const navigateToGame = useCallback((game: Game) => {
        if (onSelectGame) {
            onSelectGame(game);
        } else {
            route(`/game/${game.slug}`);
        }
    }, [onSelectGame]);

    const selectSuggestion = useCallback((game: Game) => {
        navigateToGame(game);
        skipNextDebounceRef.current = true;
        setLocalSearchTerm('');
        onSearchChange('');
        setShowSuggestions(false);
        setActiveSuggestion(-1);
    }, [navigateToGame, onSearchChange]);

    const clearSearch = useCallback((e?: MouseEvent) => {
        e?.preventDefault();
        skipNextDebounceRef.current = true;
        setLocalSearchTerm('');
        onSearchChange('');
        setShowSuggestions(false);
        setActiveSuggestion(-1);
        searchRef.current?.focus();
    }, [onSearchChange]);

    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (!showSuggestions || suggestions.length === 0) return;

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setActiveSuggestion(prev =>
                    prev < suggestions.length - 1 ? prev + 1 : 0
                );
                break;
            case 'ArrowUp':
                e.preventDefault();
                setActiveSuggestion(prev =>
                    prev > 0 ? prev - 1 : suggestions.length - 1
                );
                break;
            case 'Enter':
                e.preventDefault();
                if (activeSuggestion >= 0 && suggestions[activeSuggestion]) {
                    selectSuggestion(suggestions[activeSuggestion]);
                } else if (suggestions[0]) {
                    selectSuggestion(suggestions[0]);
                }
                break;
            case 'Escape':
                e.preventDefault();
                setShowSuggestions(false);
                setActiveSuggestion(-1);
                searchRef.current?.blur();
                break;
        }
    }, [showSuggestions, suggestions, activeSuggestion, selectSuggestion]);

    const handleFocus = useCallback(() => {
        if (localSearchTerm.length >= 2) {
            setShowSuggestions(suggestions.length > 0);
        }
    }, [localSearchTerm.length, suggestions.length]);

    const handleBlur = useCallback(() => {
        setTimeout(() => {
            setShowSuggestions(false);
            setActiveSuggestion(-1);
        }, 150);
    }, []);

    const highlightMatch = useCallback((text: string, term: string) => {
        if (!term || term.length < 2) return text;
        const safe = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(${safe})`, 'gi');
        const parts = text.split(regex);
        return parts.map((part, index) =>
            regex.test(part) ? (
                <mark key={index} className="bg-vj-yellow text-vj-ink px-1 rounded-vj-sm font-black">
                    {part}
                </mark>
            ) : part
        );
    }, []);

    const isSuggestionsOpen = showSuggestions && suggestions.length > 0;

    return (
        <div className="relative">
            <div className="vj-search-shell relative bg-vj-surface-2 border border-vj-border rounded-vj-sm flex items-center">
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
                    aria-controls="catalog-search-suggestions"
                    aria-activedescendant={activeSuggestion >= 0 ? `catalog-search-option-${activeSuggestion}` : undefined}
                    placeholder="Buscar juegos..."
                    aria-label="Buscar juegos por título o desarrollador"
                    value={localSearchTerm}
                    onInput={handleInputChange}
                    onKeyDown={handleKeyDown}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    className="w-full min-h-[44px] bg-transparent pl-10 pr-12 text-sm text-vj-text placeholder:text-vj-muted"
                    autoComplete="off"
                />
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

            {isSuggestionsOpen && (
                <ul
                    id="catalog-search-suggestions"
                    role="listbox"
                    ref={dropdownRef as any}
                    className="absolute top-full left-0 right-0 mt-2 bg-vj-surface/98 backdrop-blur-xl border border-vj-border rounded-vj shadow-2xl z-50 max-h-[350px] md:max-h-[550px] overflow-y-auto p-2 space-y-1"
                >
                    {suggestions.map((game, index) => (
                        <li key={`${game.id}-${index}`} role="presentation">
                            <button
                                type="button"
                                role="option"
                                id={`catalog-search-option-${index}`}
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
                                            alt={game.title}
                                            className="w-full h-full object-cover"
                                            imgClassName="w-full h-full object-cover transform transition-transform duration-500 group-hover:scale-110"
                                        />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-vj-text font-bold truncate text-base mb-0.5 group-hover:text-vj-yellow transition-colors">
                                            {highlightMatch(game.title, debouncedLocalTerm)}
                                        </div>
                                        <div className="text-vj-text-soft text-xs truncate font-medium">
                                            {renderSuggestionSubtitle ? renderSuggestionSubtitle(game) : game.developers.join(', ')}
                                        </div>
                                    </div>
                                </div>

                                {game.genre.length > 0 && (
                                    <div className="hidden sm:flex flex-wrap justify-end gap-1.5 ml-4 max-w-[170px]">
                                        {game.genre.slice(0, 2).map(genre => (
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
                    ))}

                    {suggestions.length === 10 && (
                        <li role="presentation" className="mt-1">
                            <span className="text-center text-xs text-vj-muted block py-2">
                                Escribe más caracteres para refinar la búsqueda
                            </span>
                        </li>
                    )}
                </ul>
            )}
        </div>
    );
};

export default SearchBar;
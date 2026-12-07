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
                <mark key={index} className="bg-accent-teal text-base-200 px-1 rounded">
                    {part}
                </mark>
            ) : part
        );
    }, []);

    return (
        <div className="relative">
            <div className="relative">
                <FontAwesomeIcon
                    icon={faSearch}
                    className="absolute left-3 top-1/2 transform -translate-y-1/2 text-base-content/70 text-sm pointer-events-none"
                />
                <input
                    ref={searchRef}
                    type="search"
                    placeholder="Buscar juegos..."
                    aria-label="Buscar juegos por título o desarrollador"
                    value={localSearchTerm}
                    onInput={handleInputChange}
                    onKeyDown={handleKeyDown}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    className="input input-bordered w-full pl-10 pr-10 transition-all duration-200"
                    autoComplete="off"
                />
                {localSearchTerm && (
                    <button
                        onClick={(e) => clearSearch(e as any)}
                        type="button"
                        className="btn btn-ghost btn-circle btn-sm absolute right-2 top-1/2 transform -translate-y-1/2 z-30"
                        aria-label="Limpiar búsqueda"
                    >
                        <FontAwesomeIcon icon={faTimes} />
                    </button>
                )}
            </div>

            {showSuggestions && suggestions.length > 0 && (
                <ul
                    ref={dropdownRef as any}
                    className="menu absolute top-full left-0 right-0 mt-2 bg-base-200/95 backdrop-blur-xl border border-base-300 rounded-xl shadow-2xl z-50 max-h-[350px] md:max-h-[550px] overflow-y-auto flex-nowrap p-2"
                >
                    {suggestions.map((game, index) => (
                        <li key={`${game.id}-${index}`}>
                            <a
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    selectSuggestion(game);
                                }}
                                className={`py-3 flex items-center justify-between gap-4 border-b border-base-300/50 last:border-b-0 rounded-lg group ${index === activeSuggestion ? 'active' : ''}`}
                            >
                            <div className="flex items-center gap-4 flex-1 min-w-0">
                                <div className="relative flex-shrink-0 w-24 h-14 overflow-hidden rounded-md border border-surface-700 group-hover:border-accent-teal-dark/50 transition-colors shadow-lg">
                                    <CoverImage
                                        src={game.imageCover || game.imageUrl}
                                        alt={game.title}
                                        className={'w-full h-full object-cover'}
                                        imgClassName={'w-full h-full object-cover transform transition-transform duration-500 group-hover:scale-110'}
                                    />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="text-white font-bold truncate text-base mb-0.5 group-hover:text-accent-teal transition-colors">
                                        {highlightMatch(game.title, debouncedLocalTerm)}
                                    </div>
                                    <div className="text-base-content/70 text-xs truncate font-medium opacity-80">
                                        {renderSuggestionSubtitle ? renderSuggestionSubtitle(game) : game.developers.join(', ')}
                                    </div>
                                </div>
                            </div>

                            {game.genre.length > 0 && (
                                <div className="hidden sm:flex flex-wrap justify-end gap-1.5 ml-4 max-w-[150px]">
                                    {game.genre.slice(0, 2).map(genre => (
                                        <span
                                            key={genre}
                                            className="badge badge-sm badge-outline badge-accent whitespace-nowrap text-[9px] font-bold uppercase tracking-wider"
                                        >
                                            {genre}
                                        </span>
                                    ))}
                                </div>
                            )}
                            </a>
                        </li>
                    ))}

                    {suggestions.length === 10 && (
                        <li className="disabled mt-2">
                            <span className="text-center text-xs opacity-50 flex justify-center py-2">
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
import { Game, JamGame, JamSettingRow } from './Game';



export interface CalendarPageProps {
    /** The path for routing purposes */
    path?: string;
    /** List of games to display in the calendar */
    games: Game[];
    /** Function to handle navigation back to the catalog */
    onNavigateToCatalog: () => void;
    /** Function to handle clicking on a calendar event */
    onEventClick: (game: Game) => void;
}

export interface ChartsPageProps {
    /** The path for routing purposes */
    path?: string;
    /** Combined list of games to display in the charts */
    games: Game[];
    /** Optional Game Jam games list for explicit catalog vs jam segmentation */
    jamGames?: JamGame[];
    /** Optional Game Jam venue settings for regional/event breakdown */
    jamSettings?: JamSettingRow[];
    /** Function to handle navigation back to the catalog */
    onNavigateToCatalog: () => void;
    /** Function to handle clicking on a game in the charts */
    onGameClick: (game: Game) => void;
}

export interface AboutPageProps {
    /** The path for routing purposes */
    path?: string;
    /** Function to handle navigation back to the catalog */
    onNavigateToCatalog: () => void;
}

export interface GameDetailPageProps {
    /** The path for routing purposes */
    path?: string;
    /** List of all games */
    games: Game[];
    /** The slug of the game to display */
    gameSlug?: string;
}

export interface AddGamePageProps {
    /** The path for routing purposes */
    path?: string;
    /** Function to handle adding a new game */
    onAddNewGame: (newGameData: Omit<Game, 'id' | 'slug'>) => void;
    /** Function to handle navigation back to the catalog */
    onNavigateToCatalog: () => void;
}

export interface CatalogPageProps {
    path?: string;
    games: Game[];
    filteredGames: Game[];
    allGenres: string[];
    allPlatforms: string[];
    allStores: string[];
    searchTerm: string;
    onSearchChange: (value: string) => void;
    activeFilters: Record<string, string[]>;
    onFilterChange: (category: string, value: string) => void;
    onClearCategory: (category: string) => void;
    onClearAllFilters: () => void;
    onGameClick: (game: Game) => void;
    jamGames?: Game[];
    minYear: number;
    maxYear: number;
    yearRange: { min: number; max: number } | null;
    onYearRangeChange: (range: { min: number; max: number }) => void;
    isLoading?: boolean;
    isRefreshing?: boolean;
    onRefresh?: (force?: boolean) => void;
}

export interface DeveloperPageProps {
    /** The path for routing purposes */
    path?: string;
    /** The slug of the developer to display */
    devSlug?: string;
    /** List of all main catalog games */
    games: Game[];
    /** List of all Game Jam games */
    jamGames: Game[];
    /** Function to handle clicking on a game */
    onGameClick: (game: Game) => void;
}
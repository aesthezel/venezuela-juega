import { memo } from 'preact/compat';
import { useMemo, useState, useEffect } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faTrash,
    faChevronDown,
    faCalendarAlt,
    faCheck,
    faFilter,
    faTags,
    faDesktop,
    faStore,
    faFont
} from '@fortawesome/free-solid-svg-icons';
import { GameStatus } from "@/types";
import AlphaFilter from './AlphaFilter';

interface FilterPanelProps {
    genres: string[];
    platforms: string[];
    stores: string[];
    activeFilters: Record<string, string[]>;
    onFilterChange: (category: string, value: string) => void;
    onClearCategory: (category: string) => void;
    onClearAll?: () => void;
    clearAllEnabled?: boolean;
    minYear: number;
    maxYear: number;
    yearRange: { min: number; max: number } | null;
    onYearRangeChange: (range: { min: number; max: number }) => void;
    alpha: string | null;
    onAlphaChange: (value: string | null) => void;
}

const AccordionItem = ({ id, title, icon, isOpen, onClick, children, badgeCount }: { id: string; title: string; icon: any; isOpen: boolean; onClick: () => void; children: any; badgeCount?: number }) => {
    const contentId = `filter-section-${id}`;
    return (
        <div className="bg-vj-surface-2/60 mb-2 border border-vj-border/60 rounded-vj overflow-hidden">
            <button
                type="button"
                className="flex w-full items-center justify-between gap-3 cursor-pointer min-h-[44px] py-2.5 px-3 text-left hover:bg-vj-surface-2 transition-colors"
                onClick={onClick}
                aria-expanded={isOpen}
                aria-controls={contentId}
            >
                <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 shrink-0 rounded-vj-sm flex items-center justify-center transition-colors ${isOpen ? 'bg-vj-cyan text-vj-ink' : 'bg-vj-surface text-vj-text-soft border border-vj-border/60'}`}>
                        <FontAwesomeIcon icon={icon} className="text-sm" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col items-start leading-tight min-w-0">
                        <span className="text-xs font-bold uppercase tracking-[0.08em] text-vj-text">
                            {title}
                        </span>
                        {badgeCount !== undefined && badgeCount > 0 && !isOpen && (
                            <span className="text-xs text-vj-yellow font-bold mt-0.5">
                                {badgeCount} {badgeCount === 1 ? 'seleccionado' : 'seleccionados'}
                            </span>
                        )}
                    </div>
                </div>
                <FontAwesomeIcon
                    icon={faChevronDown}
                    aria-hidden="true"
                    className={`text-xs text-vj-muted shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-vj-cyan' : ''}`}
                />
            </button>

            {isOpen && (
                <div id={contentId} className="px-3 pb-3.5 pt-1">
                    {children}
                </div>
            )}
        </div>
    );
};

const FilterList = ({ items, selectedItems, onToggleItem, category, onClear }: { items: string[]; selectedItems: string[]; onToggleItem: (category: string, item: string) => void; category: string; onClear: (category: string) => void }) => {
    const sortedItems = useMemo(() => [...items].sort(), [items]);
    const selectedSet = useMemo(() => new Set(selectedItems), [selectedItems]);

    return (
        <div className="space-y-3">
            {selectedItems.length > 0 && (
                <div className="flex justify-end">
                    <button
                        type="button"
                        onClick={() => onClear(category)}
                        className="min-h-[36px] vj-hit-44 px-3 rounded-vj-sm text-xs font-bold text-vj-red hover:bg-vj-red/15 uppercase tracking-wider transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                        Limpiar
                    </button>
                </div>
            )}
            <div className="max-h-60 overflow-y-auto pr-1 custom-scrollbar space-y-1">
                {sortedItems.map(item => {
                    const isSelected = selectedSet.has(item);
                    return (
                        <label
                            key={item}
                            className={`px-3 py-2 min-h-[44px] rounded-vj-sm cursor-pointer flex items-center justify-between gap-2 group/item transition-colors border ${
                                isSelected
                                    ? 'bg-vj-cyan/10 border-vj-cyan/40'
                                    : 'hover:bg-vj-surface border-transparent'
                            }`}
                        >
                            <span className={`text-sm transition-colors ${isSelected ? 'text-vj-cyan font-bold' : 'text-vj-text-soft font-medium group-hover/item:text-vj-text'}`}>
                                {item}
                            </span>
                            <input
                                type="checkbox"
                                className="checkbox checkbox-sm border-vj-border checked:bg-vj-yellow checked:text-vj-ink checked:border-vj-yellow"
                                checked={isSelected}
                                onChange={() => onToggleItem(category, item)}
                            />
                        </label>
                    );
                })}
            </div>
        </div>
    );
};

const FilterButtons = ({ items, category, activeItems, onFilterChange }: {
    items: string[];
    category: string;
    activeItems: string[];
    onFilterChange: (category: string, value: string) => void;
}) => (
    <div className="flex flex-wrap gap-2 pt-1">
        {items.map(item => {
            const isActive = activeItems.includes(item);

            return (
                <button
                    key={item}
                    type="button"
                    onClick={() => onFilterChange(category, item)}
                    aria-pressed={isActive}
                    className={`min-h-[36px] vj-hit-44 px-3 py-1.5 rounded-vj-sm border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isActive
                            ? 'bg-vj-yellow text-vj-ink border-vj-yellow font-black'
                            : 'bg-vj-surface text-vj-text-soft border-vj-border/70 hover:border-vj-cyan hover:text-vj-text'
                    }`}
                >
                    {isActive && <FontAwesomeIcon icon={faCheck} className="text-xs" aria-hidden="true" />}
                    <span>{item}</span>
                </button>
            );
        })}
    </div>
);

const YearRangeInputs = ({ minYear, maxYear, yearRange, onYearRangeChange }: { minYear: number; maxYear: number; yearRange: { min: number; max: number } | null; onYearRangeChange: (range: { min: number; max: number }) => void }) => {
    const [minVal, setMinVal] = useState<string>(String(yearRange?.min ?? minYear));
    const [maxVal, setMaxVal] = useState<string>(String(yearRange?.max ?? maxYear));

    useEffect(() => {
        setMinVal(String(yearRange?.min ?? minYear));
        setMaxVal(String(yearRange?.max ?? maxYear));
    }, [yearRange, minYear, maxYear]);

    const commitChanges = () => {
        let newMin = parseInt(minVal, 10);
        let newMax = parseInt(maxVal, 10);

        if (isNaN(newMin)) newMin = minYear;
        if (isNaN(newMax)) newMax = maxYear;

        newMin = Math.max(minYear, Math.min(newMin, maxYear));
        newMax = Math.max(minYear, Math.min(newMax, maxYear));

        if (newMin > newMax) {
            [newMin, newMax] = [newMax, newMin];
        }

        const currentMin = yearRange?.min ?? minYear;
        const currentMax = yearRange?.max ?? maxYear;
        // Avoid setting manual year filter if user blurred without changing values
        if (newMin === currentMin && newMax === currentMax && !yearRange) {
            return;
        }

        onYearRangeChange({ min: newMin, max: newMax });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Enter') {
            (e.target as HTMLInputElement).blur();
        }
    };

    return (
        <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
                <label
                    htmlFor="catalog-year-min"
                    className="block text-xs text-vj-muted font-bold uppercase tracking-wider mb-1.5"
                >
                    Desde
                </label>
                <input
                    id="catalog-year-min"
                    type="number"
                    value={minVal}
                    onInput={(e) => setMinVal(e.currentTarget.value)}
                    onBlur={commitChanges}
                    onKeyDown={handleKeyDown}
                    className="w-full min-h-[44px] px-3 rounded-vj-sm bg-vj-surface border border-vj-border text-vj-text text-sm font-bold text-center focus:border-vj-cyan"
                    placeholder={String(minYear)}
                />
            </div>
            <div>
                <label
                    htmlFor="catalog-year-max"
                    className="block text-xs text-vj-muted font-bold uppercase tracking-wider mb-1.5"
                >
                    Hasta
                </label>
                <input
                    id="catalog-year-max"
                    type="number"
                    value={maxVal}
                    onInput={(e) => setMaxVal(e.currentTarget.value)}
                    onBlur={commitChanges}
                    onKeyDown={handleKeyDown}
                    className="w-full min-h-[44px] px-3 rounded-vj-sm bg-vj-surface border border-vj-border text-vj-text text-sm font-bold text-center focus:border-vj-cyan"
                    placeholder={String(maxYear)}
                />
            </div>
        </div>
    );
};

const FilterPanel = ({
    genres,
    platforms,
    stores,
    activeFilters,
    onFilterChange,
    onClearCategory,
    onClearAll,
    clearAllEnabled,
    minYear,
    maxYear,
    yearRange,
    onYearRangeChange,
    alpha,
    onAlphaChange
}: FilterPanelProps) => {

    const [openSection, setOpenSection] = useState<string | null>('status');
    const hasActiveCategories = Object.values(activeFilters || {}).some(filters => filters && filters.length > 0);
    const hasActiveFilters = hasActiveCategories || clearAllEnabled || (yearRange && (yearRange.min !== minYear || yearRange.max !== maxYear)) || alpha !== null;

    const toggleSection = (sectionId: string) => {
        setOpenSection(openSection === sectionId ? null : sectionId);
    };

    const handleClearAllClick = (e: MouseEvent) => {
        e.preventDefault();
        if (!hasActiveFilters) return;
        onAlphaChange?.(null);
        onClearAll?.();
    };

    return (
        <div className="animate-fade-in flex flex-col">
            <div className="space-y-2 pr-1">
                <AccordionItem
                    id="status"
                    title="Estado de desarrollo"
                    icon={faFilter}
                    isOpen={openSection === 'status'}
                    onClick={() => toggleSection('status')}
                    badgeCount={activeFilters.status?.length}
                >
                    <FilterButtons
                        items={Object.values(GameStatus)}
                        category="status"
                        activeItems={activeFilters.status || []}
                        onFilterChange={onFilterChange}
                    />
                </AccordionItem>

                <AccordionItem
                    id="alpha"
                    title="Inicial del título"
                    icon={faFont}
                    isOpen={openSection === 'alpha'}
                    onClick={() => toggleSection('alpha')}
                    badgeCount={alpha ? 1 : 0}
                >
                    <AlphaFilter activeAlpha={alpha} onAlphaChange={onAlphaChange} className="md:justify-center" />
                </AccordionItem>

                <AccordionItem
                    id="genre"
                    title="Géneros"
                    icon={faTags}
                    isOpen={openSection === 'genre'}
                    onClick={() => toggleSection('genre')}
                    badgeCount={activeFilters.genre?.length}
                >
                    <FilterList
                        items={genres}
                        selectedItems={activeFilters.genre || []}
                        onToggleItem={onFilterChange}
                        category="genre"
                        onClear={onClearCategory}
                    />
                </AccordionItem>

                <AccordionItem
                    id="stores"
                    title="Tiendas"
                    icon={faStore}
                    isOpen={openSection === 'stores'}
                    onClick={() => toggleSection('stores')}
                    badgeCount={activeFilters.stores?.length}
                >
                    <FilterList
                        items={stores}
                        selectedItems={activeFilters.stores || []}
                        onToggleItem={onFilterChange}
                        category="stores"
                        onClear={onClearCategory}
                    />
                </AccordionItem>

                <AccordionItem
                    id="platform"
                    title="Plataformas"
                    icon={faDesktop}
                    isOpen={openSection === 'platform'}
                    onClick={() => toggleSection('platform')}
                    badgeCount={activeFilters.platform?.length}
                >
                    <FilterList
                        items={platforms}
                        selectedItems={activeFilters.platform || []}
                        onToggleItem={onFilterChange}
                        category="platform"
                        onClear={onClearCategory}
                    />
                </AccordionItem>

                <AccordionItem
                    id="year"
                    title="Año de lanzamiento"
                    icon={faCalendarAlt}
                    isOpen={openSection === 'year'}
                    onClick={() => toggleSection('year')}
                    badgeCount={(yearRange && (yearRange.min !== minYear || yearRange.max !== maxYear)) ? 1 : 0}
                >
                    <YearRangeInputs
                        minYear={minYear}
                        maxYear={maxYear}
                        yearRange={yearRange}
                        onYearRangeChange={onYearRangeChange}
                    />
                </AccordionItem>
            </div>

            <div className="pt-4 mt-2">
                <button
                    type="button"
                    onClick={handleClearAllClick}
                    disabled={!hasActiveFilters}
                    className={`min-h-[44px] w-full rounded-vj-sm border text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors ${
                        hasActiveFilters
                            ? 'border-vj-red/70 text-[#FF8A95] hover:bg-vj-red hover:text-vj-ink cursor-pointer'
                            : 'border-vj-border/50 text-vj-muted opacity-60 cursor-not-allowed'
                    }`}
                >
                    <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
                    <span>Reiniciar todos los filtros</span>
                </button>
            </div>
        </div>
    );
};

export default memo(FilterPanel);
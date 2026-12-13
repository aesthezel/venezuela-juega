import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronRight } from '@fortawesome/free-solid-svg-icons';
import type { CommunityMenuItem } from './types';

interface CommunityDropdownProps {
    currentPath: string;
    items: CommunityMenuItem[];
    onNavigate: (path: string, source?: string) => void;
    onPrefetch: (path: string) => void;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
}

const MAINTENANCE_STRIPE_STYLE = {
    backgroundImage:
        'repeating-linear-gradient(135deg, rgba(242,182,61,0.10) 0 6px, transparent 6px 12px)',
};

export const CommunityDropdown = ({
    currentPath,
    items,
    onNavigate,
    onPrefetch,
    onMouseEnter,
    onMouseLeave,
}: CommunityDropdownProps) => {
    if (items.length === 0) return null;

    return (
        <div
            id="community-dropdown"
            role="region"
            aria-label="Menú de Comunidad"
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
            className="hidden md:block absolute left-0 top-full pt-2.5 z-50 w-[336px]"
        >
            <div className="rounded-vj bg-vj-surface/95 backdrop-blur-2xl border border-vj-border shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-2.5 animate-megamenu-in">
                <p className="text-xs font-black uppercase tracking-[0.14em] text-vj-muted px-3 pt-1 pb-2">
                    Comunidad
                </p>

                <div className="flex flex-col gap-1">
                    {items.map((item) => {
                        const active =
                            currentPath === item.path ||
                            currentPath.startsWith(`${item.path}/`);
                        return (
                            <button
                                key={item.path}
                                type="button"
                                onMouseEnter={() => onPrefetch(item.path)}
                                onFocus={() => onPrefetch(item.path)}
                                onClick={() => onNavigate(item.path, 'header_community')}
                                aria-current={active ? 'page' : undefined}
                                title={item.maintenance ? 'En mantenimiento' : undefined}
                                style={item.maintenance ? MAINTENANCE_STRIPE_STYLE : undefined}
                                className={`relative w-full min-h-[44px] flex items-center gap-3 p-2.5 rounded-vj-sm text-left transition-all group/item cursor-pointer ${
                                    active
                                        ? 'bg-vj-surface-2 border border-vj-border'
                                        : 'hover:bg-vj-surface-2/70 border border-transparent'
                                } ${item.maintenance ? 'ring-1 ring-vj-yellow/35 opacity-90' : ''}`}
                            >
                                <div
                                    className={`w-10 h-10 rounded-vj-sm shrink-0 flex items-center justify-center border border-vj-border-soft ${item.iconBgClass}`}
                                >
                                    <FontAwesomeIcon
                                        icon={item.icon}
                                        className={`text-sm ${item.iconColorClass}`}
                                        aria-hidden="true"
                                    />
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold text-vj-text truncate">
                                            {item.label}
                                        </span>
                                        {item.maintenance && (
                                            <>
                                                <span className="sr-only">(en mantenimiento)</span>
                                                <span
                                                    aria-hidden="true"
                                                    className="rounded-vj-sm bg-vj-yellow px-1.5 py-0.5 text-xs font-black uppercase leading-none tracking-wider text-vj-ink"
                                                >
                                                    WIP
                                                </span>
                                            </>
                                        )}
                                    </div>
                                    <p className="text-xs text-vj-text-soft leading-snug line-clamp-1 mt-0.5">
                                        {item.description}
                                    </p>
                                </div>

                                <FontAwesomeIcon
                                    icon={faChevronRight}
                                    className="text-xs text-vj-muted group-hover/item:text-vj-text group-hover/item:translate-x-0.5 transition-all shrink-0"
                                    aria-hidden="true"
                                />
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default CommunityDropdown;

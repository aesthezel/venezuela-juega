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
            <div className="rounded-vj bg-vj-surface border border-vj-border shadow-[0_16px_40px_rgba(0,0,0,0.5)] p-2 animate-megamenu-in">
                <p className="text-xs font-medium text-vj-muted px-3 pt-1 pb-2">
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
                                className={`relative w-full min-h-[44px] flex items-center gap-3 p-2.5 rounded-vj-sm text-left transition-colors group/item cursor-pointer ${
                                    active
                                        ? 'bg-vj-surface-2 border border-vj-hairline'
                                        : 'hover:bg-vj-surface-2/70 border border-transparent'
                                } ${item.maintenance ? 'ring-1 ring-vj-yellow/35 opacity-90' : ''}`}
                            >
                                <div className="w-9 h-9 rounded-md shrink-0 flex items-center justify-center border border-vj-hairline bg-vj-bg-deep/60">
                                    <FontAwesomeIcon
                                        icon={item.icon}
                                        className="text-sm text-vj-text-soft"
                                        aria-hidden="true"
                                    />
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-medium text-vj-text truncate">
                                            {item.label}
                                        </span>
                                        {item.maintenance && (
                                            <>
                                                <span className="sr-only">(en mantenimiento)</span>
                                                <span
                                                    aria-hidden="true"
                                                    className="rounded-md bg-vj-yellow px-1.5 py-0.5 text-[11px] font-semibold leading-none text-vj-ink"
                                                >
                                                    WIP
                                                </span>
                                            </>
                                        )}
                                    </div>
                                    <p className="text-xs text-vj-muted leading-snug line-clamp-1 mt-0.5">
                                        {item.description}
                                    </p>
                                </div>

                                <FontAwesomeIcon
                                    icon={faChevronRight}
                                    className="text-xs text-vj-muted group-hover/item:text-vj-text transition-colors shrink-0"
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

import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faSteam,
    faItchIo,
    faPlaystation,
    faXbox,
    faGooglePlay,
    faApple,
    faMeta,
} from '@fortawesome/free-brands-svg-icons';
import { faGamepad, faGlobe } from '@fortawesome/free-solid-svg-icons';
import { LinkIcon } from '@/common/components/icons';
import { trackExternalStore } from '@/utils/analytics';

interface StoreButtonProps {
    store: { name: string; url: string };
    gameSlug?: string;
    gameTitle?: string;
}

// Colores de tienda validados >= 4.5:1 WCAG AA en estado normal y hover
const storeStyles: Record<string, { icon: any; className: string }> = {
    'Steam': {
        icon: faSteam,
        className: 'bg-[#172337] hover:bg-[#2a475e] text-white border-transparent',
    },
    'Itch': {
        icon: faItchIo,
        className: 'bg-[#fa5c5c] hover:bg-[#ff7a7a] text-vj-ink border-transparent',
    },
    'Nintendo Shop': {
        icon: faGamepad,
        className: 'bg-[#e60012] hover:bg-[#c80010] text-white border-transparent',
    },
    'PlayStation Store': {
        icon: faPlaystation,
        className: 'bg-[#0070d1] hover:bg-[#005bb0] text-white border-transparent',
    },
    'Microsoft Store': {
        icon: faXbox,
        className: 'bg-[#107c10] hover:bg-[#0d660d] text-white border-transparent',
    },
    'Play Store': {
        icon: faGooglePlay,
        className: 'bg-[#00a185] hover:bg-[#00b899] text-vj-ink border-transparent',
    },
    'App Store': {
        icon: faApple,
        className: 'bg-[#000000] hover:bg-[#333333] text-white border-transparent',
    },
    'Meta': {
        icon: faMeta,
        className: 'bg-[#0062d6] hover:bg-[#0050b3] text-white border-transparent',
    },
    'GOG': {
        icon: faGamepad,
        className: 'bg-[#c99aff] hover:bg-[#d8b8ff] text-vj-ink border-transparent',
    },
    'Epic Games': {
        icon: faGamepad,
        className: 'bg-[#2a2a2a] hover:bg-[#3a3a3a] text-white border border-vj-border',
    },
    'Default': {
        icon: faGlobe,
        className: 'bg-vj-surface-2 hover:bg-vj-border text-vj-text border border-vj-border',
    },
};

const StoreButton = ({ store, gameSlug, gameTitle }: StoreButtonProps) => {
    const style = storeStyles[store.name] || storeStyles['Default'];

    return (
        <a
            href={store.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-vj-sm text-xs font-medium transition-colors ${style.className}`}
            onClick={() => {
                if (gameSlug && gameTitle) {
                    trackExternalStore({ slug: gameSlug, title: gameTitle }, store.name, store.url);
                }
            }}
        >
            <FontAwesomeIcon icon={style.icon} aria-hidden="true" />
            <span>{store.name}</span>
            <LinkIcon />
        </a>
    );
};

export default StoreButton;
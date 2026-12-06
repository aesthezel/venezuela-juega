import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTwitch, faYoutube } from '@fortawesome/free-brands-svg-icons';
import type { StreamPlatform } from '../types';
import { getStreamPlatformMeta } from '../urlParser';

interface StreamPlatformBadgeProps {
    platform: StreamPlatform;
    variant?: 'pill' | 'icon';
    size?: 'sm' | 'md';
    className?: string;
}

const KickGlyph = ({ className = 'w-3 h-3' }: { className?: string }) => (
    <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className={className}
        aria-hidden="true"
    >
        <path d="M4 3h4.8v6.9L14.9 3H20l-6.6 8.3L20.4 21H15l-6.2-7.8V21H4V3z" />
    </svg>
);

export const StreamPlatformIcon = ({
    platform,
    className = 'w-3.5 h-3.5',
}: {
    platform: StreamPlatform;
    className?: string;
}) => {
    if (platform === 'youtube') {
        return <FontAwesomeIcon icon={faYoutube} className={className} aria-hidden="true" />;
    }
    if (platform === 'twitch') {
        return <FontAwesomeIcon icon={faTwitch} className={className} aria-hidden="true" />;
    }
    return <KickGlyph className={className} />;
};

/**
 * Insignia de plataforma de streaming usando los tokens semánticos `stream-*`.
 */
const StreamPlatformBadge = ({
    platform,
    variant = 'pill',
    size = 'sm',
    className = '',
}: StreamPlatformBadgeProps) => {
    const meta = getStreamPlatformMeta(platform);

    if (variant === 'icon') {
        const boxSize = size === 'md' ? 'w-8 h-8' : 'w-6 h-6';
        return (
            <span
                title={meta.label}
                aria-label={meta.label}
                className={`inline-flex items-center justify-center rounded-lg border ${boxSize} ${meta.badgeClasses} ${className}`}
            >
                <StreamPlatformIcon platform={platform} className={size === 'md' ? 'w-4 h-4' : 'w-3 h-3'} />
            </span>
        );
    }

    const padding = size === 'md' ? 'px-3 py-1 text-xs gap-2' : 'px-2.5 py-0.5 text-[11px] gap-1.5';

    return (
        <span
            className={`inline-flex items-center rounded-full border font-bold tracking-wide ${padding} ${meta.badgeClasses} ${className}`}
        >
            <StreamPlatformIcon platform={platform} className={size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
            <span>{meta.label}</span>
        </span>
    );
};

export default StreamPlatformBadge;

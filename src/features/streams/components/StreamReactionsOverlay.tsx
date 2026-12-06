import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFire } from '@fortawesome/free-solid-svg-icons';
import {
    STREAM_REACTIONS,
    type FloatingReactionEvent,
    type ReactionEmojiKey,
    type StreamItem,
} from '../types';

/**
 * Carril externo de burbujas flotantes para reacciones en tiempo real.
 * Vive siempre fuera de cualquier `<iframe>` para cumplir estrictamente con
 * las políticas de Twitch y YouTube (sin overlays sobre el reproductor).
 */
export const FloatingReactionsLayer = ({
    reactions,
}: {
    reactions: FloatingReactionEvent[];
}) => {
    return (
        <div
            data-testid="external-reactions-stage"
            aria-hidden={reactions.length === 0 ? undefined : 'true'}
            className="relative h-11 w-full overflow-hidden rounded-xl border border-surface-700/70 bg-base-100/65 flex items-center justify-center px-3"
        >
            {reactions.length === 0 ? (
                <p className="text-[11px] text-base-content/50 text-center truncate">
                    Envía una reacción — se muestra en este carril externo para respetar las políticas de Twitch y YouTube
                </p>
            ) : (
                reactions.map((rx) => (
                    <span
                        key={rx.id}
                        className="vj-reaction-bubble absolute bottom-1.5 text-xl sm:text-2xl select-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.6)]"
                        style={
                            {
                                left: `${rx.xOffsetPercent}%`,
                                '--rx-drift-mid': `${rx.driftMidPx}px`,
                                '--rx-drift-end': `${rx.driftEndPx}px`,
                            } as Record<string, string>
                        }
                    >
                        {rx.emoji}
                    </span>
                ))
            )}
        </div>
    );
};

interface StreamReactionBarProps {
    stream: StreamItem;
    counts: Record<ReactionEmojiKey, number>;
    floatingReactions: FloatingReactionEvent[];
    hypeLevel: number;
    onReact: (key: ReactionEmojiKey) => void;
    roomLabel?: string;
}

export const StreamReactionBar = ({
    stream,
    counts,
    floatingReactions,
    hypeLevel,
    onReact,
    roomLabel,
}: StreamReactionBarProps) => {
    return (
        <div className="rounded-2xl border border-surface-700 bg-base-200/80 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                        <FontAwesomeIcon icon={faFire} className="text-brand-gold" aria-hidden="true" />
                        {roomLabel || 'Reacciones en vivo'}
                    </span>
                    <span className="text-[11px] text-base-content/55">
                        Vista previa interactiva · próximo sync en SpacetimeDB
                    </span>
                </div>

                {/* Hype Pulse Meter */}
                <div className="flex items-center gap-2 min-w-[145px]">
                    <span className="text-[11px] font-bold text-brand-gold whitespace-nowrap">
                        Hype {hypeLevel}%
                    </span>
                    <div
                        className="w-24 h-2 rounded-full bg-base-300 overflow-hidden border border-surface-700"
                        role="progressbar"
                        aria-label="Nivel de hype del stream"
                        aria-valuenow={hypeLevel}
                        aria-valuemin={0}
                        aria-valuemax={100}
                    >
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-accent-teal via-brand-gold to-brand-red transition-all duration-300"
                            style={{ width: `${hypeLevel}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* External Floating Reactions Lane (strictly outside iframes) */}
            <FloatingReactionsLayer reactions={floatingReactions} />

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Reaccionar a ${stream.title}`}>
                {STREAM_REACTIONS.map((item) => {
                    const total = counts[item.key] ?? 0;
                    return (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => onReact(item.key)}
                            aria-label={`Reaccionar con ${item.label} (${total})`}
                            className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl border border-surface-700 bg-base-300/60 hover:bg-base-300 hover:border-accent-teal/50 active:scale-95 transition-all text-xs font-bold text-white cursor-pointer"
                        >
                            <span className="text-base leading-none" aria-hidden="true">
                                {item.emoji}
                            </span>
                            <span className="text-base-content/75 hidden sm:inline">{item.label}</span>
                            <span className="font-mono text-[11px] text-accent-teal tabular-nums">
                                {total}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

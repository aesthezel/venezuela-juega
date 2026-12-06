import { useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCircleCheck,
    faLayerGroup,
    faLink,
    faPlay,
    faPlus,
    faTriangleExclamation,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import {
    STREAM_CATEGORIES,
    type AddLocalStreamInput,
    type ParsedStreamUrl,
    type StreamCategory,
    type StreamItem,
} from '../types';
import {
    getStreamKindLabel,
    getStreamPlatformMeta,
    parseStreamUrl,
} from '../urlParser';
import StreamPlatformBadge from './StreamPlatformBadge';

interface StreamUrlTesterProps {
    isOpen: boolean;
    onClose: () => void;
    initialUrl?: string;
    onPlayNow: (parsed: ParsedStreamUrl, input: AddLocalStreamInput) => void;
    onPlayAsCoStream?: (parsed: ParsedStreamUrl, input: AddLocalStreamInput) => void;
    onSaveLocal: (input: AddLocalStreamInput) => StreamItem | null;
}

const SAMPLE_PRESETS = [
    { label: 'YouTube Live', url: 'https://www.youtube.com/live/jfKfPfyJRdk' },
    { label: 'Twitch Canal', url: 'https://www.twitch.tv/twitch' },
    { label: 'Kick Canal', url: 'https://kick.com/kick' },
    { label: 'YouTube @Handle', url: 'https://www.youtube.com/@venezuelajuega/live' },
] as const;

const INPUT_CLASS =
    'w-full h-11 px-3.5 rounded-xl bg-base-100/85 border border-surface-700 text-sm text-white placeholder:text-base-content/40 focus:outline-none focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/25 transition-colors';

const StreamUrlTester = ({
    isOpen,
    onClose,
    initialUrl = '',
    onPlayNow,
    onPlayAsCoStream,
    onSaveLocal,
}: StreamUrlTesterProps) => {
    const [urlInput, setUrlInput] = useState(initialUrl);
    const [title, setTitle] = useState('');
    const [streamerName, setStreamerName] = useState('');
    const [category, setCategory] = useState<StreamCategory>('variety');
    const [isHighlighted, setIsHighlighted] = useState(true);
    const [savedMsg, setSavedMsg] = useState<string | null>(null);

    useEffect(() => {
        if (initialUrl) {
            setUrlInput(initialUrl);
        }
    }, [initialUrl]);

    const parsed = useMemo(() => parseStreamUrl(urlInput), [urlInput]);

    if (!isOpen) return null;

    const buildInput = (): AddLocalStreamInput => ({
        url: urlInput.trim(),
        title: title.trim() || undefined,
        streamerName: streamerName.trim() || undefined,
        category,
        isHighlighted,
    });

    const handlePlayNow = (e: Event) => {
        e.preventDefault();
        if (!parsed) return;
        setSavedMsg(null);
        onPlayNow(parsed, buildInput());
    };

    const handleSaveLocal = () => {
        if (!parsed) return;
        const created = onSaveLocal(buildInput());
        if (created) {
            setSavedMsg(`"${created.title}" se guardó en tu sesión local.`);
        }
    };

    const handlePlayAsCoStream = () => {
        if (!parsed || !onPlayAsCoStream) return;
        setSavedMsg(null);
        onPlayAsCoStream(parsed, buildInput());
    };

    const hasInput = urlInput.trim().length > 0;
    const platformMeta = parsed ? getStreamPlatformMeta(parsed.platform) : null;

    return (
        <section
            aria-label="Probador y reproductor rápido de URLs de stream"
            className="rounded-3xl border border-accent-teal/40 bg-base-200/95 p-5 sm:p-6 shadow-2xl space-y-5 animate-fade-in"
        >
            <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                    <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2.5">
                        <FontAwesomeIcon icon={faLink} className="text-accent-teal text-base" aria-hidden="true" />
                        Probar URL de YouTube, Twitch o Kick
                    </h2>
                    <p className="text-xs sm:text-sm text-base-content/70 leading-relaxed">
                        Pega cualquier enlace público para validar su formato embebible y reproducirlo al instante en el escenario principal o guardarlo en tu navegador.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Cerrar probador de URLs"
                    className="w-10 h-10 rounded-xl bg-base-300/70 hover:bg-base-300 border border-surface-700 text-base-content/70 hover:text-white flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
                >
                    <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                </button>
            </div>

            {/* Quick Format Examples */}
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-base-content/60 mr-1">Ejemplos:</span>
                {SAMPLE_PRESETS.map((sample) => (
                    <button
                        key={sample.label}
                        type="button"
                        onClick={() => {
                            setUrlInput(sample.url);
                            setSavedMsg(null);
                        }}
                        className="px-3 py-1 rounded-xl border border-surface-700 bg-base-100/70 hover:border-accent-teal/50 text-xs font-semibold text-base-content/85 hover:text-white transition-colors cursor-pointer"
                    >
                        {sample.label}
                    </button>
                ))}
            </div>

            <form onSubmit={handlePlayNow} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="stream-url-input" className="text-xs font-bold text-base-content/85">
                        URL del stream o canal
                    </label>
                    <input
                        id="stream-url-input"
                        type="url"
                        value={urlInput}
                        onInput={(e) => {
                            setUrlInput((e.target as HTMLInputElement).value);
                            setSavedMsg(null);
                        }}
                        placeholder="https://www.twitch.tv/tu_canal, https://www.youtube.com/live/ID o https://kick.com/tu_canal"
                        className={INPUT_CLASS}
                    />
                </div>

                {/* Live Parser Inspection */}
                {hasInput && (
                    <div
                        role="status"
                        className={`rounded-2xl border p-4 text-xs space-y-2 ${
                            parsed?.embeddable
                                ? 'border-accent-teal/40 bg-accent-teal/10 text-base-content/90'
                                : parsed
                                ? 'border-brand-gold/40 bg-brand-gold/10 text-base-content/90'
                                : 'border-brand-red/45 bg-brand-red/10 text-brand-red'
                        }`}
                    >
                        {parsed && platformMeta ? (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <StreamPlatformBadge platform={parsed.platform} size="sm" />
                                        <span className="font-bold text-white">
                                            {getStreamKindLabel(parsed.kind)}
                                        </span>
                                        <span className="font-mono text-accent-teal">
                                            {parsed.displayIdentifier}
                                        </span>
                                    </div>
                                    <span className="inline-flex items-center gap-1.5 font-bold">
                                        <FontAwesomeIcon
                                            icon={parsed.embeddable ? faCircleCheck : faTriangleExclamation}
                                            className={parsed.embeddable ? 'text-accent-teal' : 'text-brand-gold'}
                                            aria-hidden="true"
                                        />
                                        {parsed.embeddable ? 'Listo para embed iframe' : 'Solo enlace externo'}
                                    </span>
                                </div>
                                {parsed.embedUrl ? (
                                    <p className="font-mono text-[11px] text-base-content/65 break-all">
                                        Embed: {parsed.embedUrl}
                                    </p>
                                ) : (
                                    <p className="text-base-content/85 leading-relaxed">
                                        {parsed.unavailableReason}
                                    </p>
                                )}
                            </>
                        ) : (
                            <div className="flex items-start gap-2.5">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
                                <div className="space-y-1">
                                    <p className="font-bold">URL no reconocida o insegura.</p>
                                    <p className="text-base-content/75">
                                        Formatos admitidos: YouTube (<code className="font-mono">youtube.com/live/ID</code>, <code className="font-mono">watch?v=ID</code>, <code className="font-mono">youtu.be/ID</code>, <code className="font-mono">channel/UC...</code>), Twitch (<code className="font-mono">twitch.tv/canal</code>, <code className="font-mono">videos/ID</code>, <code className="font-mono">clips.twitch.tv/slug</code>) y Kick (<code className="font-mono">kick.com/canal</code>).
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Optional Metadata */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                        <label htmlFor="stream-title-input" className="text-xs font-bold text-base-content/80">
                            Título (opcional)
                        </label>
                        <input
                            id="stream-title-input"
                            type="text"
                            maxLength={90}
                            value={title}
                            onInput={(e) => setTitle((e.target as HTMLInputElement).value)}
                            placeholder="Ej: Torneo Clasificatorio"
                            className={INPUT_CLASS}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label htmlFor="stream-streamer-input" className="text-xs font-bold text-base-content/80">
                            Streamer (opcional)
                        </label>
                        <input
                            id="stream-streamer-input"
                            type="text"
                            maxLength={50}
                            value={streamerName}
                            onInput={(e) => setStreamerName((e.target as HTMLInputElement).value)}
                            placeholder="Nombre visible"
                            className={INPUT_CLASS}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label htmlFor="stream-category-select" className="text-xs font-bold text-base-content/80">
                            Categoría
                        </label>
                        <select
                            id="stream-category-select"
                            value={category}
                            onChange={(e) => setCategory((e.target as HTMLSelectElement).value as StreamCategory)}
                            className={INPUT_CLASS}
                        >
                            {STREAM_CATEGORIES.map((cat) => (
                                <option key={cat.value} value={cat.value} className="bg-base-200 text-white">
                                    {cat.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-base-content/85 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={isHighlighted}
                            onChange={(e) => setIsHighlighted((e.target as HTMLInputElement).checked)}
                            className="checkbox checkbox-sm checkbox-accent"
                        />
                        <span>Marcar como Highlighted Stream al guardar</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            disabled={!parsed}
                            onClick={handleSaveLocal}
                            className="btn btn-outline border-surface-700 hover:border-accent-teal btn-sm h-10 px-4 rounded-xl font-bold gap-2"
                        >
                            <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
                            <span>Guardar en sesión local</span>
                        </button>
                        {onPlayAsCoStream && (
                            <button
                                type="button"
                                disabled={!parsed}
                                onClick={handlePlayAsCoStream}
                                className="btn btn-outline border-accent-teal/50 text-accent-teal hover:bg-accent-teal hover:text-surface-950 btn-sm h-10 px-4 rounded-xl font-bold gap-2"
                            >
                                <FontAwesomeIcon icon={faLayerGroup} aria-hidden="true" />
                                <span>Añadir como Co-Stream</span>
                            </button>
                        )}
                        <button
                            type="submit"
                            disabled={!parsed}
                            className="btn btn-primary btn-sm h-10 px-5 rounded-xl font-bold gap-2"
                        >
                            <FontAwesomeIcon icon={faPlay} aria-hidden="true" />
                            <span>Reproducir ahora</span>
                        </button>
                    </div>
                </div>

                {savedMsg && (
                    <p role="status" className="text-xs font-semibold text-accent-teal">
                        {savedMsg}
                    </p>
                )}
            </form>
        </section>
    );
};

export default StreamUrlTester;

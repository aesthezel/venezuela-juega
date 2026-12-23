import { useEffect, useRef, useState } from 'preact/hooks';
import type { Picker } from 'emoji-picker-element';
import type { EmojiClickEvent } from 'emoji-picker-element/shared';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFaceSmile, faNoteSticky, faXmark } from '@fortawesome/free-solid-svg-icons';
import { CUSTOM_CHAT_EMOJIS, CUSTOM_CHAT_STICKERS } from '../chatEmojiRegistry';

export type SelectedChatEmoji =
    | { type: 'unicode'; value: string }
    | { type: 'custom'; value: string; url: string }
    | { type: 'sticker'; value: string; url: string };

interface StreamEmojiPickerProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (selection: SelectedChatEmoji) => void;
}

type PickerMode = 'emojis' | 'stickers';

const SPANISH_EMOJI_DATA_URL =
    'https://cdn.jsdelivr.net/npm/emoji-picker-element-data@^1/es/cldr/data.json';

/**
 * Selector de emojis estilo Discord basado en `<emoji-picker>` (Web Component con IndexedDB),
 * con búsqueda en español, soporte de banderas vía `country-flag-emoji-polyfill`,
 * emojis personalizados por shortcode y pestaña preparada para stickers de la comunidad.
 */
const StreamEmojiPicker = ({ isOpen, onClose, onSelect }: StreamEmojiPickerProps) => {
    const [mode, setMode] = useState<PickerMode>('emojis');
    const [isElementReady, setIsElementReady] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const pickerRef = useRef<Picker | null>(null);

    // Carga diferida del Web Component solo cuando el usuario abre el selector
    useEffect(() => {
        if (!isOpen) return;
        let active = true;
        import('emoji-picker-element')
            .then(() => {
                if (active) setIsElementReady(true);
            })
            .catch(() => {
                /* fallback silencioso si el entorno no soporta Web Components/IndexedDB */
            });
        return () => {
            active = false;
        };
    }, [isOpen]);

    // Cerrar con Escape o clic fuera
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        const handlePointerDown = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousedown', handlePointerDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousedown', handlePointerDown);
        };
    }, [isOpen, onClose]);

    // Inyectar emojis personalizados y escuchar `emoji-click` en `<emoji-picker>`
    useEffect(() => {
        if (!isOpen || mode !== 'emojis' || !isElementReady) return;
        const picker = pickerRef.current;
        if (!picker) return;

        picker.customEmoji = CUSTOM_CHAT_EMOJIS;

        const handleEmojiClick = (event: EmojiClickEvent) => {
            const { unicode, emoji } = event.detail;
            if (unicode) {
                onSelect({ type: 'unicode', value: unicode });
            } else if (emoji && 'url' in emoji) {
                const code = emoji.shortcodes?.[0] ?? emoji.name;
                onSelect({
                    type: 'custom',
                    value: `:${code}:`,
                    url: emoji.url,
                });
            }
        };

        picker.addEventListener('emoji-click', handleEmojiClick);
        return () => {
            picker.removeEventListener('emoji-click', handleEmojiClick);
        };
    }, [isOpen, mode, isElementReady, onSelect]);

    if (!isOpen) return null;

    return (
        <div
            ref={containerRef}
            role="dialog"
            aria-label="Selector de emojis y stickers del chat"
            data-testid="stream-chat-emoji-picker"
            className="absolute bottom-full left-0 right-0 mb-2 z-40 rounded-vj border border-surface-700 bg-base-200/98 backdrop-blur-xl shadow-2xl overflow-hidden"
        >
            {/* Discord-style Picker Header */}
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 border-b border-surface-700 bg-base-300/50">
                <div className="flex items-center gap-1" role="tablist" aria-label="Tipo de contenido">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'emojis'}
                        onClick={() => setMode('emojis')}
                        className={`inline-flex min-h-11 items-center gap-1.5 px-2.5 py-1 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                            mode === 'emojis'
                                ? 'bg-accent-teal/15 text-accent-teal border border-accent-teal/40'
                                : 'text-base-content/70 hover:text-white'
                        }`}
                    >
                        <FontAwesomeIcon icon={faFaceSmile} className="text-xs" aria-hidden="true" />
                        <span>Emojis</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'stickers'}
                        onClick={() => setMode('stickers')}
                        className={`inline-flex min-h-11 items-center gap-1.5 px-2.5 py-1 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                            mode === 'stickers'
                                ? 'bg-brand-gold/15 text-brand-gold border border-brand-gold/40'
                                : 'text-base-content/70 hover:text-white'
                        }`}
                    >
                        <FontAwesomeIcon icon={faNoteSticky} className="text-xs" aria-hidden="true" />
                        <span>Stickers</span>
                    </button>
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Cerrar selector de emojis"
                    className="min-w-11 min-h-11 rounded-vj-sm text-base-content/60 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                >
                    <FontAwesomeIcon icon={faXmark} className="text-xs" aria-hidden="true" />
                </button>
            </div>

            {mode === 'emojis' ? (
                <div className="p-1.5">
                    <emoji-picker
                        ref={pickerRef as any}
                        class="vj-emoji-picker"
                        style={{
                            '--num-columns': '6',
                            '--emoji-size': '2rem',
                            '--emoji-padding': '0.375rem',
                        } as Record<string, string>}
                        locale="es"
                        data-source={SPANISH_EMOJI_DATA_URL}
                    />
                </div>
            ) : (
                <div className="h-[310px] p-4 flex flex-col items-center justify-center text-center space-y-2">
                    {CUSTOM_CHAT_STICKERS.length === 0 ? (
                        <>
                            <FontAwesomeIcon icon={faNoteSticky} className="text-2xl text-brand-gold/60" aria-hidden="true" />
                            <p className="text-xs font-semibold text-white">Stickers de la comunidad próximamente</p>
                            <p className="text-xs text-base-content/65 max-w-[230px] leading-relaxed">
                                Muy pronto podrás enviar stickers personalizados de videojuegos venezolanos y canales verificados aquí.
                            </p>
                        </>
                    ) : (
                        <div className="grid grid-cols-3 gap-2 w-full overflow-y-auto">
                            {CUSTOM_CHAT_STICKERS.map((st) => (
                                <button
                                    key={st.id}
                                    type="button"
                                    onClick={() =>
                                        onSelect({
                                            type: 'sticker',
                                            value: st.shortcode,
                                            url: st.url,
                                        })
                                    }
                                    className="min-h-11 p-2 rounded-vj-sm border border-surface-700 bg-base-100/70 hover:border-accent-teal/50 flex flex-col items-center gap-1 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                >
                                    <img
                                        src={st.url}
                                        alt={st.name}
                                        className="w-14 h-14 object-contain"
                                    />
                                    <span className="text-xs text-base-content/75 truncate w-full">
                                        {st.name}
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default StreamEmojiPicker;

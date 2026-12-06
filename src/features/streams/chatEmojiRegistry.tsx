import type { ComponentChildren } from 'preact';
import type { CustomEmoji } from 'emoji-picker-element/shared';

export interface CustomChatSticker {
    id: string;
    name: string;
    shortcode: string;
    url: string;
    category: string;
}

/**
 * Diccionario de emojis personalizados de la comunidad Venezuela Juega.
 * En la base de datos se almacena únicamente el shortcode (ej: `:vj:`),
 * nunca HTML crudo, y aquí se resuelve a `<img>` al renderizar el mensaje.
 */
export const CUSTOM_CHAT_EMOJIS: CustomEmoji[] = [
    {
        name: 'vj',
        shortcodes: ['vj', 'venezuela_juega'],
        url: '/brand/venezuela-juega-white.png',
        category: 'Venezuela Juega',
    },
];

/**
 * Registro extensible para stickers personalizados de la comunidad (futuro).
 */
export const CUSTOM_CHAT_STICKERS: CustomChatSticker[] = [];

const CUSTOM_EMOJI_BY_SHORTCODE = new Map<string, { name: string; url: string }>();
for (const item of CUSTOM_CHAT_EMOJIS) {
    const codes = item.shortcodes && item.shortcodes.length > 0 ? item.shortcodes : [item.name];
    for (const code of codes) {
        CUSTOM_EMOJI_BY_SHORTCODE.set(`:${code.toLowerCase()}:`, {
            name: item.name,
            url: item.url,
        });
    }
}

const SHORTCODE_SPLIT_RE = /(:[a-zA-Z0-9_+-]+:)/g;

/**
 * Renderiza texto de chat reemplazando únicamente los `:shortcodes:` registrados
 * por imágenes seguras `<img />`, preservando texto plano y emojis Unicode (incluyendo banderas).
 */
export function renderChatMessageWithEmojis(body: string): ComponentChildren {
    if (!body || !body.includes(':')) return body;

    const parts = body.split(SHORTCODE_SPLIT_RE);
    if (parts.length === 1) return body;

    return parts.map((part, idx) => {
        if (part.startsWith(':') && part.endsWith(':')) {
            const match = CUSTOM_EMOJI_BY_SHORTCODE.get(part.toLowerCase());
            if (match) {
                return (
                    <img
                        key={`${idx}-${match.name}`}
                        src={match.url}
                        alt={part}
                        title={part}
                        loading="lazy"
                        decoding="async"
                        className="inline-block w-5 h-5 align-text-bottom object-contain mx-0.5 select-none"
                    />
                );
            }
        }
        return part;
    });
}

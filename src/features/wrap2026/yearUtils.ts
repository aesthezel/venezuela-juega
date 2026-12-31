import type { Game } from '@/types';
import { parseReleaseDate } from '@/common/components/layout/header/headerData';

export function extractGameYear(game: Game): number | null {
    const parsed = parseReleaseDate(game.releaseDate);
    if (parsed) {
        const y = parsed.getFullYear();
        if (y >= 1980 && y <= 2099) return y;
    }

    const releaseMatch = String(game.releaseDate || '').match(/\b(19|20)\d{2}\b/);
    if (releaseMatch) return Number(releaseMatch[0]);

    const editionMatch = String(game.Jam_Edition || '').match(/\b(19|20)\d{2}\b/);
    if (editionMatch) return Number(editionMatch[0]);

    return null;
}

/**
 * Lightweight and robust YAML/JSON frontmatter parser for markdown content files.
 *
 * Generic and feature-agnostic: usable by any content-driven module
 * (game jams, docs, blog posts, etc.).
 */

export interface ParsedFrontmatter {
    attributes: Record<string, any>;
    body: string;
}

function parseScalar(val: string): any {
    const trimmed = val.trim();
    if (trimmed === '') return '';
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (trimmed === 'null') return null;

    // Number check
    if (!isNaN(Number(trimmed)) && !trimmed.startsWith('0x') && /^-?\d+(\.\d+)?$/.test(trimmed)) {
        return Number(trimmed);
    }

    // Quoted strings
    if (
        (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
        (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
        return trimmed.slice(1, -1);
    }

    // Date ISO format check (YYYY-MM-DD local-safe, or full ISO timestamp)
    const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnlyMatch) {
        const y = Number(dateOnlyMatch[1]);
        const m = Number(dateOnlyMatch[2]);
        const day = Number(dateOnlyMatch[3]);
        const d = new Date(y, m - 1, day);
        if (!isNaN(d.getTime()) && d.getFullYear() === y && d.getMonth() === m - 1 && d.getDate() === day) {
            return d;
        }
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.*$/.test(trimmed)) {
        const d = new Date(trimmed);
        if (!isNaN(d.getTime())) return d;
    }

    // Inline array: [a, b, c]
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        const inner = trimmed.slice(1, -1).trim();
        if (!inner) return [];
        return inner.split(',').map((s) => parseScalar(s));
    }

    return trimmed;
}

/**
 * Simple YAML parser that supports keys, values, nested objects, and lists.
 */
export function parseYaml(yamlText: string): Record<string, any> {
    const lines = yamlText.split(/\r?\n/);
    const result: Record<string, any> = {};

    let currentKey = '';
    let currentList: any[] | null = null;
    let currentObject: Record<string, any> | null = null;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        // Skip empty lines or full comment lines
        if (!trimmed || trimmed.startsWith('#')) continue;

        // Detect indentation
        const indent = line.search(/\S/);

        // List item under a key: "  - item" or "- item"
        if (trimmed.startsWith('- ')) {
            const itemVal = trimmed.slice(2).trim();

            if (!currentList) {
                currentList = [];
                currentObject = null;
                if (currentKey) {
                    result[currentKey] = currentList;
                }
            }

            // Check if list item is key-value pair: "- key: value" (skip quoted scalars & URLs)
            const isQuoted =
                (itemVal.startsWith('"') && itemVal.endsWith('"')) ||
                (itemVal.startsWith("'") && itemVal.endsWith("'"));
            const colonIdx = !isQuoted ? itemVal.indexOf(':') : -1;
            if (colonIdx > 0 && !itemVal.startsWith('http://') && !itemVal.startsWith('https://')) {
                const subKey = itemVal.slice(0, colonIdx).trim();
                const subVal = itemVal.slice(colonIdx + 1).trim();
                const objItem: Record<string, any> = {};
                objItem[subKey] = parseScalar(subVal);
                currentList.push(objItem);
            } else {
                currentList.push(parseScalar(itemVal));
            }
            continue;
        }

        // Key-value pair at root or sub-level
        const colonIdx = trimmed.indexOf(':');
        if (colonIdx > -1) {
            const key = trimmed.slice(0, colonIdx).trim();
            const val = trimmed.slice(colonIdx + 1).trim();

            if (indent > 0 && currentList && currentList.length > 0) {
                const lastItem = currentList[currentList.length - 1];
                if (lastItem && typeof lastItem === 'object' && !Array.isArray(lastItem)) {
                    lastItem[key] = parseScalar(val);
                    continue;
                }
            }

            if (indent > 0 && currentObject && currentKey) {
                // Sub-property
                currentObject[key] = parseScalar(val);
                continue;
            }

            // Reset current list/object context for top-level key
            currentKey = key;
            currentList = null;

            if (val === '') {
                // Could be parent of list or nested object
                currentObject = {};
                result[key] = currentObject;
            } else {
                currentObject = null;
                result[key] = parseScalar(val);
            }
        }
    }

    return result;
}

/**
 * Extracts frontmatter delimited by `---` and returns attributes + body.
 */
export function extractFrontmatter(rawContent: string): ParsedFrontmatter {
    const cleaned = rawContent.replace(/^\uFEFF/, '');
    const trimmed = cleaned.trim();

    // Check for JSON directly
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
            const parsed = JSON.parse(trimmed);
            return { attributes: parsed, body: '' };
        } catch {
            // fallback
        }
    }

    // Handle empty frontmatter: ---\n---
    const emptyMatch = cleaned.match(/^---\s*\r?\n---\s*(?:\r?\n|$)([\s\S]*)$/);
    if (emptyMatch) {
        return { attributes: {}, body: (emptyMatch[1] || '').trim() };
    }

    // Frontmatter regex: matches opening --- and closing ---
    const match = cleaned.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)([\s\S]*)$/);

    if (match) {
        const yamlStr = match[1];
        const bodyStr = match[2] || '';
        const attributes = parseYaml(yamlStr);
        return { attributes, body: bodyStr.trim() };
    }

    return { attributes: {}, body: trimmed };
}

/** Normalizes any attribute value (Date, string, number) into a valid Date or null. */
export function parseDate(val: any): Date | null {
    if (!val) return null;
    if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
    if (typeof val === 'string') {
        const dateOnly = val.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (dateOnly) {
            const y = Number(dateOnly[1]);
            const m = Number(dateOnly[2]);
            const day = Number(dateOnly[3]);
            const localDate = new Date(y, m - 1, day);
            return !isNaN(localDate.getTime()) &&
                localDate.getFullYear() === y &&
                localDate.getMonth() === m - 1 &&
                localDate.getDate() === day
                ? localDate
                : null;
        }
    }
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
}

/**
 * Normalizes an attribute into a list of non-empty strings.
 * Accepts arrays (`tags: [a, b]`) or comma-separated strings (`tags: a, b`).
 */
export function toStringArray(value: unknown): string[] {
    if (Array.isArray(value)) {
        return value.map((v) => String(v).trim()).filter(Boolean);
    }
    if (typeof value === 'string') {
        return value
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean);
    }
    return [];
}

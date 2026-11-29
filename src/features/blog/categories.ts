export interface BlogCategoryMeta {
    value: string;
    label: string;
    icon: string;
    color: string;
}

export const BLOG_CATEGORIES: BlogCategoryMeta[] = [
    { value: 'noticias', label: 'Noticias', icon: '📰', color: '#00a185' },
    { value: 'devlog', label: 'Devlog', icon: '🛠️', color: '#6366f1' },
    { value: 'analisis', label: 'Análisis', icon: '🎮', color: '#ec4899' },
    { value: 'entrevistas', label: 'Entrevistas', icon: '🎙️', color: '#f2b63d' },
    { value: 'comunidad', label: 'Comunidad', icon: '🤝', color: '#14b8a6' },
    { value: 'tutoriales', label: 'Tutoriales', icon: '📘', color: '#8b5cf6' },
    { value: 'general', label: 'General', icon: '✨', color: '#64748b' },
];

const CATEGORY_MAP = new Map(BLOG_CATEGORIES.map((c) => [c.value, c]));

export function getBlogCategoryMeta(value: string): BlogCategoryMeta {
    const key = (value || 'general').trim().toLowerCase();
    return (
        CATEGORY_MAP.get(key) ?? {
            value: key,
            label: key.charAt(0).toUpperCase() + key.slice(1),
            icon: '✨',
            color: '#6366f1',
        }
    );
}

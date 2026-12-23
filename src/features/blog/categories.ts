import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
    faBookOpen,
    faCode,
    faGamepad,
    faHandshake,
    faMicrophone,
    faNewspaper,
    faTag,
} from '@fortawesome/free-solid-svg-icons';

export interface BlogCategoryMeta {
    value: string;
    label: string;
    icon: string;
    faIcon: IconDefinition;
    color: string;
}

export const BLOG_CATEGORIES: BlogCategoryMeta[] = [
    { value: 'noticias', label: 'Noticias', icon: 'noticias', faIcon: faNewspaper, color: '#4CC38A' },
    { value: 'devlog', label: 'Devlog', icon: 'devlog', faIcon: faCode, color: '#5CA9E6' },
    { value: 'analisis', label: 'Análisis', icon: 'analisis', faIcon: faGamepad, color: '#B56AA6' },
    { value: 'entrevistas', label: 'Entrevistas', icon: 'entrevistas', faIcon: faMicrophone, color: '#FFD02B' },
    { value: 'comunidad', label: 'Comunidad', icon: 'comunidad', faIcon: faHandshake, color: '#4CC38A' },
    { value: 'tutoriales', label: 'Tutoriales', icon: 'tutoriales', faIcon: faBookOpen, color: '#3B72E6' },
    { value: 'general', label: 'General', icon: 'general', faIcon: faTag, color: '#7C7F8C' },
];

const CATEGORY_MAP = new Map(BLOG_CATEGORIES.map((c) => [c.value, c]));

export function getBlogCategoryMeta(value: string): BlogCategoryMeta {
    const key = (value || 'general').trim().toLowerCase();
    return (
        CATEGORY_MAP.get(key) ?? {
            value: key,
            label: key.charAt(0).toUpperCase() + key.slice(1),
            icon: 'general',
            faIcon: faTag,
            color: '#7C7F8C',
        }
    );
}

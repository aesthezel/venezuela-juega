import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
    faBook,
    faBriefcase,
    faCoins,
    faGraduationCap,
    faHandshake,
    faScaleBalanced,
    faWrench,
} from '@fortawesome/free-solid-svg-icons';
import type { DocCategory } from './types';

export interface DocCategoryMeta {
    label: string;
    icon: string;
    faIcon: IconDefinition;
    color: string;
    description: string;
}

export const DOC_CATEGORIES: Record<string, DocCategoryMeta> = {
    legal: {
        label: 'Legal',
        icon: 'legal',
        faIcon: faScaleBalanced,
        color: '#3B72E6',
        description: 'Propiedad intelectual, registros, contratos y cumplimiento.',
    },
    business: {
        label: 'Negocio',
        icon: 'business',
        faIcon: faBriefcase,
        color: '#FFD02B',
        description: 'Modelos de negocio, monetización, publisher y pitch.',
    },
    technical: {
        label: 'Técnico',
        icon: 'technical',
        faIcon: faWrench,
        color: '#4CC38A',
        description: 'Herramientas, engines, pipelines y buenas prácticas.',
    },
    academic: {
        label: 'Académico',
        icon: 'academic',
        faIcon: faGraduationCap,
        color: '#B56AA6',
        description: 'Papers, investigaciones, tesis y estudios de la industria.',
    },
    community: {
        label: 'Comunidad',
        icon: 'community',
        faIcon: faHandshake,
        color: '#5CA9E6',
        description: 'Guías de comunidad, eventos, networking y colaboración.',
    },
    funding: {
        label: 'Financiamiento',
        icon: 'funding',
        faIcon: faCoins,
        color: '#d97736',
        description: 'Grants, fondos, inversión y oportunidades económicas.',
    },
};

export const DEFAULT_DOC_ACCENT = '#7C7F8C';

export function getDocCategoryMeta(category?: DocCategory): DocCategoryMeta {
    if (category && DOC_CATEGORIES[category]) return DOC_CATEGORIES[category];
    return {
        label: category ? String(category) : 'General',
        icon: 'general',
        faIcon: faBook,
        color: DEFAULT_DOC_ACCENT,
        description: 'Recursos para la comunidad de videojuegos venezolana.',
    };
}

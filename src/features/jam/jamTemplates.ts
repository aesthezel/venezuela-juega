import { parseDate } from '@/common/markdown';
import type {
    JamEvent,
    JamEventLifecycleStatus,
    JamSectionBlock,
} from './types';

export interface JamOrganizerView {
    id: string;
    jamId: string;
    jamIdBigInt: bigint;
    userId: string;
    role: 'co_organizer' | 'editor';
    addedBy: string;
    createdAtMs: number;
}

export interface JamEditorFormState {
    slug: string;
    edition: string;
    eventStatus: JamEventLifecycleStatus;
    isFeatured: boolean;
    sortPriority: number;
    name: string;
    shortName: string;
    tagline: string;
    organizerName: string;
    platform: string;
    startDateIso: string;
    endDateIso: string;
    registrationOpenIso: string;
    registrationCloseIso: string;
    registrationUrl: string;
    registrationLabel: string;
    submissionUrl: string;
    onlineUrl: string;
    heroImage: string;
    heroGradient: string;
    logoUrl: string;
    accentColor: string;
    accentTextColor: string;
    isCharity: boolean;
    donationUrl: string;
    donationGoal: string;
    attendanceMode: 'online' | 'offline' | 'hybrid';
    locationVenue: string;
    locationAddress: string;
    locationCity: string;
    locationState: string;
    locationCountry: string;
    jamOrgUid: string;
    gamesTitle: string;
    gamesSubtitle: string;
    statsParticipants: string;
    statsSubmissions: string;
    statsCountries: string;
    sections: JamSectionBlock[];
}

export interface JamMutationInput {
    slug: string;
    edition: string;
    eventStatus: string;
    isFeatured: boolean;
    sortPriority: number;
    name: string;
    shortName: string;
    tagline: string;
    organizerName: string;
    platform: string;
    startDateIso: string;
    endDateIso: string;
    registrationOpenIso: string;
    registrationCloseIso: string;
    registrationUrl: string;
    registrationLabel: string;
    submissionUrl: string;
    onlineUrl: string;
    heroImage: string;
    heroGradient: string;
    logoUrl: string;
    accentColor: string;
    accentTextColor: string;
    isCharity: boolean;
    donationUrl: string;
    donationGoal: string;
    attendanceMode: string;
    locationVenue: string;
    locationAddress: string;
    locationCity: string;
    locationState: string;
    locationCountry: string;
    jamOrgUid: string;
    gamesTitle: string;
    gamesSubtitle: string;
    statsJson: string;
    sectionsJson: string;
    changeSummary: string;
    submitForReview: boolean;
    publishNow: boolean;
}

export type JamSectionCategory = 'structure' | 'content' | 'logistics' | 'community';

export interface JamSectionCatalogEntry {
    type: JamSectionBlock['type'];
    label: string;
    description: string;
    category: JamSectionCategory;
}

export const JAM_SECTION_CATALOG: readonly JamSectionCatalogEntry[] = [
    {
        type: 'hero',
        label: 'Portada (Hero)',
        description: 'Cabecera principal con logo, título, fechas, estado y botones de acción.',
        category: 'structure',
    },
    {
        type: 'countdown',
        label: 'Cuenta regresiva',
        description: 'Temporizador en vivo hacia el inicio de la jam u otra fecha clave.',
        category: 'structure',
    },
    {
        type: 'stats',
        label: 'Métricas rápidas',
        description: 'Barra de números destacados (participantes, juegos, sedes).',
        category: 'structure',
    },
    {
        type: 'about',
        label: 'Acerca de / Objetivos',
        description: 'Tarjetas explicativas sobre la dinámica, temática o propósito del evento.',
        category: 'content',
    },
    {
        type: 'schedule',
        label: 'Cronograma',
        description: 'Línea de tiempo con fases, fechas, iconos y descripciones.',
        category: 'content',
    },
    {
        type: 'markdown',
        label: 'Bloque libre (Markdown)',
        description: 'Reglas, mentores, agenda extendida o texto enriquecido con imágenes.',
        category: 'content',
    },
    {
        type: 'faq',
        label: 'Preguntas frecuentes',
        description: 'Acordeón desplegable para resolver dudas comunes de los jammers.',
        category: 'content',
    },
    {
        type: 'venue',
        label: 'Sede y ubicación',
        description: 'Datos presenciales/híbridos, horario, Discord, Google Maps y mapa embebido.',
        category: 'logistics',
    },
    {
        type: 'embed',
        label: 'Recurso embebido',
        description: 'Mapa, formulario o video embebido mediante enlace HTTPS.',
        category: 'logistics',
    },
    {
        type: 'cta',
        label: 'Llamado a la acción',
        description: 'Cierre de página con botones para inscribirse, donar o ver juegos.',
        category: 'logistics',
    },
    {
        type: 'sponsors',
        label: 'Sponsors y aliados',
        description: 'Franja de logotipos de patrocinadores, universidades y comunidades.',
        category: 'community',
    },
    {
        type: 'prizes',
        label: 'Premios / Categorías',
        description: 'Carrusel de menciones, categorías o premios especiales.',
        category: 'community',
    },
    {
        type: 'donation',
        label: 'Causa benéfica / Donación',
        description: 'Bloque solidario con descripción, imagen opcional, meta y enlace.',
        category: 'community',
    },
    {
        type: 'games',
        label: 'Juegos de la edición',
        description: 'Galería automática de juegos enlazados por sede (jam_org_uid) y edición.',
        category: 'community',
    },
];

export const JAM_HERO_GRADIENT_PRESETS: readonly { label: string; value: string }[] = [
    { label: 'Noche Venezuela (Azul + Violeta)', value: 'from-[#141519] via-[#2b58ba] to-[#6b3b62]' },
    { label: 'Cian Profundo', value: 'from-[#141519] via-[#3b7db3] to-[#2b58ba]' },
    { label: 'Escenario Carmesí', value: 'from-[#141519] via-[#c9373b] to-[#6b3b62]' },
    { label: 'Grafito Minimal', value: 'from-[#141519] via-[#23252D] to-[#1A1B21]' },
];

export const JAM_TEMPLATE_IDS = ['ggj-site', 'online-jam', 'charity-jam', 'blank'] as const;
export type JamTemplateId = (typeof JAM_TEMPLATE_IDS)[number];

export interface JamTemplateDefinition {
    id: JamTemplateId;
    name: string;
    subtitle: string;
    badge: string;
    build: () => JamEditorFormState;
}

function createUniqueSectionId(base: string, existingIds: Iterable<string>): string {
    const taken = new Set(Array.from(existingIds));
    const cleanBase = base
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'section';
    if (!taken.has(cleanBase)) return cleanBase;
    for (let i = 1; i <= 999; i++) {
        const candidate = `${cleanBase}-${i}`;
        if (!taken.has(candidate)) return candidate;
    }
    return `${cleanBase}-${Date.now()}`;
}

export function createDefaultSection(
    type: JamSectionBlock['type'],
    existingIds: Iterable<string>
): JamSectionBlock {
    const id = createUniqueSectionId(type, existingIds);
    switch (type) {
        case 'hero':
            return { id, type: 'hero', enabled: true };
        case 'countdown':
            return { id, type: 'countdown', enabled: true, label: 'para el inicio' };
        case 'stats':
            return {
                id,
                type: 'stats',
                enabled: true,
                title: 'EN NÚMEROS',
                items: [
                    { label: 'Participantes', value: 80, suffix: '+' },
                    { label: 'Horas de creación', value: 48, suffix: 'h' },
                    { label: 'Juegos creados', value: 15, suffix: '+' },
                ],
            };
        case 'about':
            return {
                id,
                type: 'about',
                enabled: true,
                title: 'Acerca de esta jam',
                subtitle: 'Crea, aprende y conecta en comunidad',
                items: [
                    {
                        icon: '🎮',
                        title: 'Crea en 48 horas',
                        description: 'Forma un equipo, explora el tema oficial y publica un prototipo jugable.',
                    },
                    {
                        icon: '🤝',
                        title: 'Comunidad abierta',
                        description: 'No importa tu experiencia previa: artistas, músicos, programadores y diseñadores son bienvenidos.',
                    },
                ],
            };
        case 'sponsors':
            return {
                id,
                type: 'sponsors',
                enabled: true,
                title: 'Sponsors y aliados',
                items: [],
            };
        case 'prizes':
            return {
                id,
                type: 'prizes',
                enabled: true,
                title: 'Categorías destacadas',
                subtitle: 'Reconocemos la creatividad y el esfuerzo de los equipos',
                items: [
                    {
                        category: 'Mejor juego general',
                        emoji: '🏆',
                        color: 'warning',
                        description: 'El prototipo más completo y divertido de esta edición.',
                    },
                ],
            };
        case 'donation':
            return {
                id,
                type: 'donation',
                enabled: true,
                title: 'Evento benéfico',
                description:
                    'Esta edición apoya una causa solidaria de la comunidad. Cada aporte suma para amplificar su impacto.',
                ctaLabel: 'Dona ahora',
            };
        case 'schedule':
            return {
                id,
                type: 'schedule',
                enabled: true,
                title: 'Cronograma',
                items: [
                    {
                        icon: '📝',
                        label: 'Inscripciones',
                        description: 'Regístrate y únete al servidor oficial para armar equipo.',
                    },
                    {
                        icon: '🎮',
                        label: 'Maratón de desarrollo',
                        description: '48 horas de prototipado con mentorías y talleres.',
                    },
                ],
            };
        case 'games':
            return {
                id,
                type: 'games',
                enabled: true,
                title: 'Juegos de esta edición',
                subtitle: 'Prototipos creados durante la jam',
            };
        case 'venue':
            return {
                id,
                type: 'venue',
                enabled: true,
                title: 'Sede y ubicación',
                subtitle: 'Cómo llegar y participar',
                badge: 'LOGÍSTICA',
                venueName: '',
                address: '',
                city: '',
                state: '',
                country: 'VE',
                scheduleNote: '',
                descriptionMd: '',
                mapUrl: '',
                embedUrl: '',
                onlineUrl: '',
                theme: 'base-100',
            };
        case 'markdown':
            return {
                id,
                type: 'markdown',
                enabled: true,
                title: 'Reglas y recomendaciones',
                badge: 'IMPORTANTE',
                theme: 'base-200',
                contentMd:
                    '- **Equipos**: Puedes participar solo o en equipo.\n- **Respeto**: Sigue el código de conducta de la comunidad en todo momento.',
            };
        case 'embed':
            return {
                id,
                type: 'embed',
                enabled: true,
                title: 'Recurso embebido',
                subtitle: '',
                embedUrl: '',
                theme: 'base-100',
            };
        case 'faq':
            return {
                id,
                type: 'faq',
                enabled: true,
                title: 'Preguntas frecuentes',
                subtitle: 'Todo lo que necesitas saber',
                items: [
                    {
                        question: '¿Cuánto cuesta participar?',
                        answer: 'La participación es completamente gratuita.',
                    },
                ],
            };
        case 'cta':
            return {
                id,
                type: 'cta',
                enabled: true,
                icon: 'gamepad',
                title: '¿Listo para crear tu próximo videojuego?',
                description: 'Inscríbete, arma tu equipo y comparte tu prototipo con la comunidad.',
            };
    }
}

function buildEmptyBaseForm(): JamEditorFormState {
    return {
        slug: '',
        edition: '2027',
        eventStatus: 'upcoming',
        isFeatured: false,
        sortPriority: 0,
        name: '',
        shortName: '',
        tagline: '',
        organizerName: 'Venezuela Juega',
        platform: 'itch.io',
        startDateIso: '',
        endDateIso: '',
        registrationOpenIso: '',
        registrationCloseIso: '',
        registrationUrl: '',
        registrationLabel: 'Inscríbete',
        submissionUrl: '',
        onlineUrl: '',
        heroImage: '',
        heroGradient: 'from-[#141519] via-[#2b58ba] to-[#6b3b62]',
        logoUrl: '',
        accentColor: '#FFD02B',
        accentTextColor: '#111216',
        isCharity: false,
        donationUrl: '',
        donationGoal: '',
        attendanceMode: 'online',
        locationVenue: '',
        locationAddress: '',
        locationCity: '',
        locationState: '',
        locationCountry: 'VE',
        jamOrgUid: '',
        gamesTitle: '',
        gamesSubtitle: '',
        statsParticipants: '',
        statsSubmissions: '',
        statsCountries: '',
        sections: [],
    };
}

export const JAM_TEMPLATES: readonly JamTemplateDefinition[] = [
    {
        id: 'ggj-site',
        name: 'Sede Global Game Jam',
        subtitle: 'Ideal para sedes presenciales o híbridas con mapa, cronograma, reglas y FAQ.',
        badge: 'RECOMENDADA GGJ',
        build: () => ({
            ...buildEmptyBaseForm(),
            edition: '2027',
            organizerName: 'Global Game Jam Venezuela',
            platform: 'globalgamejam.org',
            attendanceMode: 'hybrid',
            accentColor: '#FFD02B',
            accentTextColor: '#111216',
            heroGradient: 'from-[#141519] via-[#2b58ba] to-[#6b3b62]',
            tagline: '48 horas para crear videojuegos en tu sede oficial de la Global Game Jam',
            sections: [
                { id: 'hero', type: 'hero', enabled: true },
                {
                    id: 'about',
                    type: 'about',
                    enabled: true,
                    title: '¿Qué es la Global Game Jam?',
                    subtitle: 'Una maratón mundial de creatividad en 48 horas',
                    items: [
                        {
                            icon: '🌍',
                            title: 'Un tema global',
                            description: 'Al iniciar el evento se revela el tema secreto que comparten todas las sedes del mundo.',
                        },
                        {
                            icon: '🤝',
                            title: 'Aprende en equipo',
                            description: 'No es una competencia: es un espacio colaborativo para experimentar junto a otros creadores.',
                        },
                        {
                            icon: '🎨',
                            title: 'Todos los perfiles suman',
                            description: 'Programación, arte, audio, narrativa, diseño y producción tienen lugar en cada equipo.',
                        },
                    ],
                },
                {
                    id: 'venue',
                    type: 'venue',
                    enabled: true,
                    title: 'Sede y ubicación',
                    subtitle: 'Participación presencial y virtual',
                    badge: 'HÍBRIDO',
                    country: 'VE',
                    theme: 'base-100',
                    descriptionMd:
                        'Indica aquí los detalles de acceso, estacionamiento, Wi-Fi, qué deben llevar los asistentes y el enlace al servidor de Discord.',
                },
                {
                    id: 'schedule',
                    type: 'schedule',
                    enabled: true,
                    title: 'Cronograma de la sede',
                    items: [
                        {
                            icon: '📝',
                            label: 'Inscripciones',
                            description: 'Regístrate en el sitio oficial y confirma tu cupo en la sede.',
                        },
                        {
                            icon: '📣',
                            label: 'Keynote y revelación del tema',
                            description: 'Apertura oficial, anuncio del tema y formación de equipos.',
                        },
                        {
                            icon: '🎮',
                            label: 'Desarrollo (48 horas)',
                            description: 'Jornada de prototipado con mentorías y checkpoints.',
                        },
                        {
                            icon: '🚀',
                            label: 'Entregas y showcase',
                            description: 'Publicación de prototipos en el portal oficial y muestras en vivo.',
                        },
                    ],
                },
                {
                    id: 'reglas-clave',
                    type: 'markdown',
                    enabled: true,
                    title: 'Reglas y recomendaciones',
                    badge: 'IMPORTANTE',
                    theme: 'base-200',
                    contentMd:
                        '- **Respeto**: Aplica el código de conducta de Global Game Jam y Venezuela Juega en todo momento.\n- **Créditos**: Declara el uso de assets externos o herramientas de terceros en la ficha de tu juego.\n- **Alcance realista**: Prioriza un prototipo corto, jugable y divertido antes que un proyecto demasiado grande.',
                },
                {
                    id: 'sponsors',
                    type: 'sponsors',
                    enabled: true,
                    title: 'Sponsors y aliados',
                    items: [],
                },
                {
                    id: 'games',
                    type: 'games',
                    enabled: true,
                    title: 'Juegos de esta sede',
                    subtitle: 'Prototipos creados durante la edición',
                },
                {
                    id: 'faq',
                    type: 'faq',
                    enabled: true,
                    title: 'Preguntas frecuentes',
                    subtitle: 'Todo lo que necesitas saber antes de llegar',
                    items: [
                        {
                            question: '¿Cuánto cuesta participar?',
                            answer: 'Consulta los detalles de tu sede; en Venezuela la mayoría de sedes comunitarias son gratuitas.',
                        },
                        {
                            question: '¿Necesito experiencia previa?',
                            answer: 'No. Es un encuentro para aprender y crear sin importar tu nivel actual.',
                        },
                        {
                            question: '¿Puedo asistir sin equipo?',
                            answer: '¡Sí! Durante el inicio de la jam organizamos una dinámica para armar equipos.',
                        },
                        {
                            question: '¿Qué debo llevar si asisto presencial?',
                            answer: 'Tu laptop o equipo de trabajo, cargadores, audífonos y muchas ganas de crear.',
                        },
                    ],
                },
                {
                    id: 'cta',
                    type: 'cta',
                    enabled: true,
                    icon: 'gamepad',
                    title: '¿Listo para hacer historia en esta sede?',
                    description: 'Reserva tu cupo, únete a la comunidad y crea un videojuego en 48 horas.',
                },
            ],
        }),
    },
    {
        id: 'online-jam',
        name: 'Game Jam Online',
        subtitle: 'Pensada para jams remotas vía Itch.io y Discord con cuenta regresiva y premios.',
        badge: 'ONLINE',
        build: () => ({
            ...buildEmptyBaseForm(),
            edition: '2027',
            platform: 'itch.io',
            attendanceMode: 'online',
            accentColor: '#5CA9E6',
            accentTextColor: '#111216',
            heroGradient: 'from-[#141519] via-[#3b7db3] to-[#2b58ba]',
            tagline: 'Crea un videojuego en línea y compártelo con toda la comunidad',
            sections: [
                { id: 'hero', type: 'hero', enabled: true },
                { id: 'countdown', type: 'countdown', enabled: true, label: 'para el inicio' },
                createDefaultSection('about', ['hero', 'countdown']),
                createDefaultSection('schedule', ['hero', 'countdown', 'about']),
                createDefaultSection('prizes', ['hero', 'countdown', 'about', 'schedule']),
                createDefaultSection('markdown', ['hero', 'countdown', 'about', 'schedule', 'prizes']),
                createDefaultSection('games', ['hero', 'countdown', 'about', 'schedule', 'prizes', 'markdown']),
                createDefaultSection('faq', ['hero', 'countdown', 'about', 'schedule', 'prizes', 'markdown', 'games']),
                createDefaultSection('cta', ['hero', 'countdown', 'about', 'schedule', 'prizes', 'markdown', 'games', 'faq']),
            ],
        }),
    },
    {
        id: 'charity-jam',
        name: 'Jam Benéfica / Solidaria',
        subtitle: 'Enfocada en recaudación de fondos con bloque de donación y sponsors.',
        badge: 'SOLIDARIA',
        build: () => ({
            ...buildEmptyBaseForm(),
            edition: '2027',
            platform: 'itch.io',
            attendanceMode: 'online',
            isCharity: true,
            accentColor: '#F0656A',
            accentTextColor: '#111216',
            heroGradient: 'from-[#141519] via-[#c9373b] to-[#6b3b62]',
            tagline: 'Jugamos y creamos para apoyar una causa real',
            sections: [
                { id: 'hero', type: 'hero', enabled: true },
                createDefaultSection('about', ['hero']),
                createDefaultSection('donation', ['hero', 'about']),
                createDefaultSection('sponsors', ['hero', 'about', 'donation']),
                createDefaultSection('schedule', ['hero', 'about', 'donation', 'sponsors']),
                createDefaultSection('games', ['hero', 'about', 'donation', 'sponsors', 'schedule']),
                createDefaultSection('faq', ['hero', 'about', 'donation', 'sponsors', 'schedule', 'games']),
                {
                    id: 'cta',
                    type: 'cta',
                    enabled: true,
                    icon: 'heart',
                    title: 'Tu aporte puede marcar la diferencia',
                    description: 'Participa creando un juego o compartiendo la causa con tu comunidad.',
                },
            ],
        }),
    },
    {
        id: 'blank',
        name: 'En blanco',
        subtitle: 'Arranca con una estructura mínima (Hero, Acerca de y FAQ) y agrega los segmentos que necesites.',
        badge: 'LIBRE',
        build: () => ({
            ...buildEmptyBaseForm(),
            sections: [
                { id: 'hero', type: 'hero', enabled: true },
                createDefaultSection('about', ['hero']),
                createDefaultSection('faq', ['hero', 'about']),
            ],
        }),
    },
];

export function slugifyJamInput(raw: string): string {
    return raw
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 120);
}

export function normalizeEditionInput(raw: string): string {
    return raw
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32);
}

function pad2(n: number): string {
    return String(n).padStart(2, '0');
}

/**
 * Convierte un string ISO (`2027-01-29T18:00:00-04:00` o `Z`) a valor compatible con `<input type="datetime-local">`.
 */
export function isoToLocalDateTimeInput(iso: string | undefined | null): string {
    const trimmed = (iso || '').trim();
    if (!trimmed) return '';
    // Preservar directamente la hora local si ya incluye offset explícito `-04:00`
    const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    if (match && /([+-]\d{2}:\d{2})$/.test(trimmed)) {
        return `${match[1]}T${match[2]}`;
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return '';
    return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}T${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`;
}

/**
 * Convierte un valor de `<input type="datetime-local">` (`YYYY-MM-DDTHH:mm`) a ISO con zona horaria de Venezuela (`-04:00`).
 */
export function localDateTimeInputToVeIso(localVal: string): string {
    const trimmed = localVal.trim();
    if (!trimmed) return '';
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
        return `${trimmed}:00-04:00`;
    }
    return trimmed;
}

function dateToVeIso(d: Date | null | undefined): string {
    if (!d) return '';
    const date = d instanceof Date ? d : new Date(d);
    if (Number.isNaN(date.getTime())) return '';
    // Convertir a UTC-4 (Venezuela no tiene horario de verano)
    const veMs = date.getTime() - 4 * 60 * 60 * 1000;
    const ve = new Date(veMs);
    return `${ve.getUTCFullYear()}-${pad2(ve.getUTCMonth() + 1)}-${pad2(ve.getUTCDate())}T${pad2(ve.getUTCHours())}:${pad2(ve.getUTCMinutes())}:00-04:00`;
}

export function buildJamDraftFromTemplate(templateId?: string | null): JamEditorFormState {
    const match = JAM_TEMPLATES.find((t) => t.id === templateId) ?? JAM_TEMPLATES[0];
    return match.build();
}

export function buildJamDraftFromEvent(jam: JamEvent): JamEditorFormState {
    const lifecycle: JamEventLifecycleStatus =
        jam.status === 'open' ||
        jam.status === 'active' ||
        jam.status === 'voting' ||
        jam.status === 'ended'
            ? jam.status
            : 'upcoming';

    const clonedSections: JamSectionBlock[] =
        jam.sections && jam.sections.length > 0
            ? (JSON.parse(JSON.stringify(jam.sections)) as JamSectionBlock[])
            : [
                  { id: 'hero', type: 'hero', enabled: true },
                  ...(jam.objectives.length > 0
                      ? [{ id: 'about', type: 'about' as const, enabled: true, items: jam.objectives }]
                      : []),
                  ...(jam.phases.length > 0
                      ? [
                            {
                                id: 'schedule',
                                type: 'schedule' as const,
                                enabled: true,
                                items: jam.phases.map((p) => ({
                                    label: p.label,
                                    icon: p.icon,
                                    description: p.description,
                                    startDate: dateToVeIso(p.startDate),
                                    endDate: dateToVeIso(p.endDate),
                                })),
                            },
                        ]
                      : []),
                  ...(jam.faqs.length > 0
                      ? [{ id: 'faq', type: 'faq' as const, enabled: true, items: jam.faqs }]
                      : []),
              ];

    return {
        slug: jam.slug,
        edition: jam.edition || '2027',
        eventStatus: lifecycle,
        isFeatured: Boolean(jam.isFeatured),
        sortPriority: jam.sortPriority ?? 0,
        name: jam.name,
        shortName: jam.shortName || jam.name,
        tagline: jam.tagline || '',
        organizerName: jam.organizerName || 'Venezuela Juega',
        platform: jam.platform || 'itch.io',
        startDateIso: dateToVeIso(jam.startDate),
        endDateIso: dateToVeIso(jam.endDate),
        registrationOpenIso: dateToVeIso(jam.registrationOpenDate),
        registrationCloseIso: dateToVeIso(jam.registrationCloseDate),
        registrationUrl: jam.registrationUrl || '',
        registrationLabel: jam.registrationLabel || 'Inscríbete',
        submissionUrl: jam.submissionUrl || '',
        onlineUrl: jam.onlineUrl || '',
        heroImage: jam.heroImage || '',
        heroGradient: jam.heroGradient || '',
        logoUrl: jam.logo || '',
        accentColor: jam.accentColor || '#FFD02B',
        accentTextColor: jam.accentTextColor || '#111216',
        isCharity: Boolean(jam.isCharity),
        donationUrl: jam.donationUrl || '',
        donationGoal: jam.donationGoal !== undefined ? String(jam.donationGoal) : '',
        attendanceMode: jam.attendanceMode || 'online',
        locationVenue: jam.locationVenue || '',
        locationAddress: jam.locationAddress || '',
        locationCity: jam.locationCity || '',
        locationState: jam.locationState || '',
        locationCountry: jam.locationCountry || 'VE',
        jamOrgUid: jam.jamUid || '',
        gamesTitle: jam.gamesTitle || '',
        gamesSubtitle: jam.gamesSubtitle || '',
        statsParticipants: jam.stats?.participants ? String(jam.stats.participants) : '',
        statsSubmissions: jam.stats?.submissions ? String(jam.stats.submissions) : '',
        statsCountries: jam.stats?.countries ? String(jam.stats.countries) : '',
        sections: clonedSections,
    };
}

function buildStatsObject(form: JamEditorFormState): JamEvent['stats'] {
    const out: NonNullable<JamEvent['stats']> = {};
    const p = Number(form.statsParticipants);
    const s = Number(form.statsSubmissions);
    const c = Number(form.statsCountries);
    if (form.statsParticipants.trim() && Number.isFinite(p) && p > 0) out.participants = Math.floor(p);
    if (form.statsSubmissions.trim() && Number.isFinite(s) && s > 0) out.submissions = Math.floor(s);
    if (form.statsCountries.trim() && Number.isFinite(c) && c > 0) out.countries = Math.floor(c);
    return Object.keys(out).length > 0 ? out : undefined;
}

export function buildPreviewJamEvent(form: JamEditorFormState, base?: JamEvent): JamEvent {
    return {
        ...base,
        slug: form.slug || 'vista-previa',
        edition: form.edition || '2027',
        name: form.name || 'Nombre de tu Game Jam',
        shortName: form.shortName || form.name || 'Tu Jam',
        tagline: form.tagline,
        status: form.eventStatus,
        isFeatured: form.isFeatured,
        sortPriority: form.sortPriority,
        startDate: parseDate(form.startDateIso || undefined),
        endDate: parseDate(form.endDateIso || undefined),
        registrationOpenDate: form.registrationOpenIso ? parseDate(form.registrationOpenIso) : undefined,
        registrationCloseDate: form.registrationCloseIso ? parseDate(form.registrationCloseIso) : undefined,
        registrationUrl: form.registrationUrl || undefined,
        registrationLabel: form.registrationLabel || undefined,
        submissionUrl: form.submissionUrl || null,
        onlineUrl: form.onlineUrl || undefined,
        organizerName: form.organizerName || 'Venezuela Juega',
        platform: form.platform || 'itch.io',
        heroImage: form.heroImage || undefined,
        heroGradient: form.heroGradient || undefined,
        logo: form.logoUrl || undefined,
        accentColor: form.accentColor || '#FFD02B',
        accentTextColor: form.accentTextColor || '#111216',
        isCharity: form.isCharity,
        donationUrl: form.donationUrl || undefined,
        donationGoal: form.donationGoal || undefined,
        attendanceMode: form.attendanceMode,
        locationVenue: form.locationVenue || undefined,
        locationAddress: form.locationAddress || undefined,
        locationCity: form.locationCity || undefined,
        locationState: form.locationState || undefined,
        locationCountry: form.locationCountry || 'VE',
        jamUid: form.jamOrgUid || undefined,
        gamesTitle: form.gamesTitle || undefined,
        gamesSubtitle: form.gamesSubtitle || undefined,
        stats: buildStatsObject(form),
        objectives: [],
        prizes: [],
        phases: [],
        faqs: [],
        sponsors: [],
        customSections: {},
        sections: form.sections,
        hasFullContent: true,
    };
}

export function buildJamMutationPayload(
    form: JamEditorFormState,
    opts: { submitForReview: boolean; publishNow: boolean; changeSummary?: string }
): JamMutationInput {
    const statsObj = buildStatsObject(form);
    const parsedPriority = Number.isFinite(Number(form.sortPriority))
        ? Math.trunc(Number(form.sortPriority))
        : 0;

    return {
        slug: slugifyJamInput(form.slug),
        edition: normalizeEditionInput(form.edition) || '2027',
        eventStatus: form.eventStatus,
        isFeatured: Boolean(form.isFeatured),
        sortPriority: Math.max(-1000, Math.min(10000, parsedPriority)),
        name: form.name.trim(),
        shortName: form.shortName.trim() || form.name.trim().slice(0, 80),
        tagline: form.tagline.trim(),
        organizerName: form.organizerName.trim() || 'Venezuela Juega',
        platform: form.platform.trim() || 'itch.io',
        startDateIso: form.startDateIso.trim(),
        endDateIso: form.endDateIso.trim(),
        registrationOpenIso: form.registrationOpenIso.trim(),
        registrationCloseIso: form.registrationCloseIso.trim(),
        registrationUrl: form.registrationUrl.trim(),
        registrationLabel: form.registrationLabel.trim() || 'Inscríbete',
        submissionUrl: form.submissionUrl.trim(),
        onlineUrl: form.onlineUrl.trim(),
        heroImage: form.heroImage.trim(),
        heroGradient: form.heroGradient.trim(),
        logoUrl: form.logoUrl.trim(),
        accentColor: form.accentColor.trim() || '#FFD02B',
        accentTextColor: form.accentTextColor.trim() || '#111216',
        isCharity: Boolean(form.isCharity),
        donationUrl: form.donationUrl.trim(),
        donationGoal: form.donationGoal.trim(),
        attendanceMode: form.attendanceMode,
        locationVenue: form.locationVenue.trim(),
        locationAddress: form.locationAddress.trim(),
        locationCity: form.locationCity.trim(),
        locationState: form.locationState.trim(),
        locationCountry: form.locationCountry.trim() || 'VE',
        jamOrgUid: form.jamOrgUid.trim(),
        gamesTitle: form.gamesTitle.trim(),
        gamesSubtitle: form.gamesSubtitle.trim(),
        statsJson: statsObj ? JSON.stringify(statsObj) : '{}',
        sectionsJson: JSON.stringify({ version: 1, sections: form.sections }),
        changeSummary: (opts.changeSummary || '').trim(),
        submitForReview: Boolean(opts.submitForReview),
        publishNow: Boolean(opts.publishNow),
    };
}

import { useRef, useState } from 'preact/hooks';
import { ComponentChildren, ComponentProps } from 'preact';
import { JSX } from 'preact/jsx-runtime';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCheckCircle,
    faCircleExclamation,
    faCloudArrowUp,
    faGamepad,
    faLink,
    faPlus,
    faSpinner,
    faStore,
    faTriangleExclamation,
    faWifi,
} from '@fortawesome/free-solid-svg-icons';
import { Game, GameStatus, AddGamePageProps } from '@/types';
import CloseIcon from '@/common/components/icons/CloseIcon';
import { PageLayout } from '@/components';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
import { generateSlug } from '@/utils';
import { useSpacetimeDB } from '@/spacetimedb/connection';

const TITLE_MIN_LENGTH = 2;
const TITLE_MAX_LENGTH = 160;
const DESCRIPTION_RECOMMENDED_MAX = 600;

const initialGameState: Omit<Game, 'id'> = {
    title: '',
    platform: [],
    slug: '',
    genre: [],
    developers: [],
    publishers: [],
    releaseDate: '',
    status: GameStatus.IN_DEVELOPMENT,
    stores: [],
    links: [],
    engine: '',
    languages: [],
    imageUrl: '',
    imageCover: '',
    imageHero: '',
    description: '',
    pitch: '',
    funding: '',
    pressKitUrl: '',
};

type FieldName = 'title' | 'description' | 'imageUrl' | 'pressKitUrl';
type FieldErrors = Partial<Record<FieldName, string>>;

const FIELD_META: Record<FieldName, { id: string; label: string }> = {
    title: { id: 'add-game-title', label: 'Título del juego' },
    description: { id: 'add-game-description', label: 'Descripción corta' },
    imageUrl: { id: 'add-game-imageUrl', label: 'URL de la imagen principal' },
    pressKitUrl: { id: 'add-game-pressKitUrl', label: 'URL del Presskit' },
};

export function normalizeHttpUrl(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
        if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
        return parsed.toString();
    } catch {
        return null;
    }
}

export function validateGameForm(game: Omit<Game, 'id'>): FieldErrors {
    const errors: FieldErrors = {};
    const title = game.title.trim();
    if (!title) {
        errors.title = 'El título del juego es obligatorio.';
    } else if (title.length < TITLE_MIN_LENGTH) {
        errors.title = `El título debe tener al menos ${TITLE_MIN_LENGTH} caracteres.`;
    } else if (title.length > TITLE_MAX_LENGTH) {
        errors.title = `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres.`;
    }

    if (!game.description.trim()) {
        errors.description = 'La descripción corta es obligatoria.';
    }

    if (game.imageUrl.trim() && !normalizeHttpUrl(game.imageUrl)) {
        errors.imageUrl = 'Ingresa una URL de imagen válida (por ejemplo, https://ejemplo.com/portada.jpg).';
    }

    if (game.pressKitUrl?.trim() && !normalizeHttpUrl(game.pressKitUrl)) {
        errors.pressKitUrl = 'Ingresa una URL válida para el presskit (por ejemplo, https://estudio.ve/presskit).';
    }

    return errors;
}

interface FormCardProps {
    step: string;
    title: string;
    subtitle?: string;
    children: ComponentChildren;
}

const FormCard = ({ step, title, subtitle, children }: FormCardProps) => (
    <section className="bg-vj-surface shadow-xl border border-vj-border/60 rounded-vj p-6 sm:p-8">
        <div className="flex items-start gap-3.5 border-b border-vj-border/50 pb-4 mb-6">
            <span
                className="w-8 h-8 rounded-vj-sm bg-vj-yellow/15 border border-vj-yellow/40 text-vj-yellow font-black text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
                aria-hidden="true"
            >
                {step}
            </span>
            <div className="min-w-0">
                <h2 className="text-[length:var(--vj-text-h3)] font-black text-vj-text leading-tight">
                    {title}
                </h2>
                {subtitle && (
                    <p className="text-xs sm:text-sm text-vj-muted mt-1 leading-relaxed">
                        {subtitle}
                    </p>
                )}
            </div>
        </div>
        <div className="space-y-5">{children}</div>
    </section>
);

type FormInputProps = {
    label: string;
    requiredMark?: boolean;
    hint?: string;
    counter?: string;
    error?: string;
} & ComponentProps<'input'>;

const FormInput = ({
    label,
    requiredMark,
    hint,
    counter,
    error,
    id,
    name,
    ...props
}: FormInputProps) => {
    const fieldId = id || (name ? `add-game-${name}` : undefined);
    const errorId = fieldId && error ? `${fieldId}-error` : undefined;
    const hintId = fieldId && hint ? `${fieldId}-hint` : undefined;
    const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

    return (
        <div className="w-full">
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <label htmlFor={fieldId} className="block text-sm font-bold text-vj-text-soft">
                    {label}
                    {requiredMark && (
                        <span className="text-vj-yellow ml-1" aria-hidden="true">
                            *
                        </span>
                    )}
                </label>
                {counter && (
                    <span className="text-[11px] font-mono text-vj-muted tabular-nums shrink-0">
                        {counter}
                    </span>
                )}
            </div>
            <input
                {...props}
                id={fieldId}
                name={name}
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={describedBy}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-vj-sm bg-vj-surface-2 border text-vj-text text-sm placeholder:text-vj-muted/70 transition-colors duration-200 focus:outline-none focus-visible:ring-2 ${
                    error
                        ? 'border-vj-red focus:border-vj-red focus-visible:ring-vj-red/30'
                        : 'border-vj-border hover:border-vj-border/90 focus:border-vj-cyan focus-visible:ring-vj-cyan/25'
                }`}
            />
            {error && errorId && (
                <p id={errorId} className="flex items-center gap-1.5 text-xs font-bold text-[#FF8A95] mt-1.5">
                    <FontAwesomeIcon icon={faCircleExclamation} className="text-[11px] shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                </p>
            )}
            {hint && hintId && !error && (
                <p id={hintId} className="text-xs text-vj-muted mt-1.5 leading-snug">
                    {hint}
                </p>
            )}
        </div>
    );
};

type FormTextareaProps = {
    label: string;
    requiredMark?: boolean;
    hint?: string;
    counter?: string;
    error?: string;
} & ComponentProps<'textarea'>;

const FormTextarea = ({
    label,
    requiredMark,
    hint,
    counter,
    error,
    id,
    name,
    ...props
}: FormTextareaProps) => {
    const fieldId = id || (name ? `add-game-${name}` : undefined);
    const errorId = fieldId && error ? `${fieldId}-error` : undefined;
    const hintId = fieldId && hint ? `${fieldId}-hint` : undefined;
    const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

    return (
        <div className="w-full">
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <label htmlFor={fieldId} className="block text-sm font-bold text-vj-text-soft">
                    {label}
                    {requiredMark && (
                        <span className="text-vj-yellow ml-1" aria-hidden="true">
                            *
                        </span>
                    )}
                </label>
                {counter && (
                    <span className="text-[11px] font-mono text-vj-muted tabular-nums shrink-0">
                        {counter}
                    </span>
                )}
            </div>
            <textarea
                {...props}
                id={fieldId}
                name={name}
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={describedBy}
                className={`w-full min-h-[116px] px-3.5 py-2.5 rounded-vj-sm bg-vj-surface-2 border text-vj-text text-sm placeholder:text-vj-muted/70 transition-colors duration-200 focus:outline-none focus-visible:ring-2 ${
                    error
                        ? 'border-vj-red focus:border-vj-red focus-visible:ring-vj-red/30'
                        : 'border-vj-border hover:border-vj-border/90 focus:border-vj-cyan focus-visible:ring-vj-cyan/25'
                }`}
            />
            {error && errorId && (
                <p id={errorId} className="flex items-center gap-1.5 text-xs font-bold text-[#FF8A95] mt-1.5">
                    <FontAwesomeIcon icon={faCircleExclamation} className="text-[11px] shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                </p>
            )}
            {hint && hintId && !error && (
                <p id={hintId} className="text-xs text-vj-muted mt-1.5 leading-snug">
                    {hint}
                </p>
            )}
        </div>
    );
};

type FormSelectProps = { label: string; hint?: string } & ComponentProps<'select'>;

const FormSelect = ({ label, hint, children, id, name, ...props }: FormSelectProps) => {
    const fieldId = id || (name ? `add-game-${name}` : undefined);
    const hintId = fieldId && hint ? `${fieldId}-hint` : undefined;
    return (
        <div className="w-full">
            <label htmlFor={fieldId} className="block text-sm font-bold text-vj-text-soft mb-1.5">
                {label}
            </label>
            <select
                {...props}
                id={fieldId}
                name={name}
                aria-describedby={hintId}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text text-sm focus:border-vj-cyan focus:outline-none focus-visible:ring-2 focus-visible:ring-vj-cyan/25 transition-colors duration-200"
            >
                {children}
            </select>
            {hint && hintId && (
                <p id={hintId} className="text-xs text-vj-muted mt-1.5 leading-snug">
                    {hint}
                </p>
            )}
        </div>
    );
};

const TagPreviewList = ({ items }: { items: string[] }) => {
    if (items.length === 0) return null;
    return (
        <div className="flex flex-wrap gap-1.5 mt-2" aria-label="Etiquetas detectadas">
            {items.map((item, idx) => (
                <span
                    key={`${item}-${idx}`}
                    className="inline-flex items-center px-2 py-0.5 rounded-vj-sm bg-vj-cyan/10 border border-vj-cyan/30 text-vj-cyan text-[11px] font-bold"
                >
                    {item}
                </span>
            ))}
        </div>
    );
};

interface SubmissionReceipt {
    title: string;
    mode: 'online' | 'offline';
    message: string;
}

const AddGamePage = ({ onAddNewGame, onNavigateToCatalog }: AddGamePageProps) => {
    const { connection, isConnected } = useSpacetimeDB();
    const toast = useToast();
    const errorSummaryRef = useRef<HTMLDivElement>(null);
    const successCardRef = useRef<HTMLDivElement>(null);

    const [game, setGame] = useState(initialGameState);
    const [linkName, setLinkName] = useState('');
    const [linkUrl, setLinkUrl] = useState('');
    const [linkError, setLinkError] = useState<string | null>(null);
    const [storeName, setStoreName] = useState('');
    const [storeUrl, setStoreUrl] = useState('');
    const [storeError, setStoreError] = useState<string | null>(null);
    const [rawArrays, setRawArrays] = useState<Record<string, string>>({
        developers: '',
        publishers: '',
        genre: '',
        platform: '',
        languages: '',
    });
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
    const [imagePreviewError, setImagePreviewError] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);

    const focusFieldById = (id: string) => {
        const el = document.getElementById(id);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.focus();
        }
    };

    const handleChange = (e: JSX.TargetedEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.currentTarget;
        const nextGame = { ...game, [name]: value };
        setGame(nextGame);
        if (name === 'imageUrl') {
            setImagePreviewError(false);
        }
        if (name in fieldErrors) {
            const rechecked = validateGameForm(nextGame);
            setFieldErrors((prev) => ({ ...prev, [name]: rechecked[name as FieldName] }));
        }
    };

    const handleFieldBlur = (field: FieldName) => {
        const rechecked = validateGameForm(game);
        if (rechecked[field] || fieldErrors[field]) {
            setFieldErrors((prev) => ({ ...prev, [field]: rechecked[field] }));
        }
    };

    const handleArrayChange = (e: JSX.TargetedEvent<HTMLInputElement>) => {
        const { name, value } = e.currentTarget;
        setRawArrays((prev) => ({ ...prev, [name]: value }));
        setGame((prev) => ({
            ...prev,
            [name]: value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
        }));
    };

    const handleAddStore = () => {
        const cleanName = storeName.trim();
        const cleanUrl = storeUrl.trim();
        if (!cleanName || !cleanUrl) {
            const msg = 'Completa tanto el nombre como la URL de la tienda para añadirla.';
            setStoreError(msg);
            toast.warning(msg, { title: 'Tienda incompleta' });
            return;
        }
        const normalizedUrl = normalizeHttpUrl(cleanUrl);
        if (!normalizedUrl) {
            const msg = 'La URL de la tienda no es válida (ej. https://store.steampowered.com/app/...).';
            setStoreError(msg);
            toast.warning(msg, { title: 'URL de tienda inválida' });
            return;
        }
        setStoreError(null);
        setGame((prev) => ({
            ...prev,
            stores: [...prev.stores, { name: cleanName, url: normalizedUrl }],
        }));
        setStoreName('');
        setStoreUrl('');
        toast.info(`Tienda "${cleanName}" añadida a la ficha.`, { title: 'Tienda agregada', duration: 3000 });
    };

    const handleRemoveStore = (index: number) => {
        setGame((prev) => ({ ...prev, stores: prev.stores.filter((_, i) => i !== index) }));
    };

    const handleAddLink = () => {
        const cleanName = linkName.trim();
        const cleanUrl = linkUrl.trim();
        if (!cleanName || !cleanUrl) {
            const msg = 'Completa tanto el nombre como la URL del enlace para añadirlo.';
            setLinkError(msg);
            toast.warning(msg, { title: 'Enlace incompleto' });
            return;
        }
        const normalizedUrl = normalizeHttpUrl(cleanUrl);
        if (!normalizedUrl) {
            const msg = 'La URL del enlace no es válida (ej. https://x.com/tu-estudio).';
            setLinkError(msg);
            toast.warning(msg, { title: 'URL de enlace inválida' });
            return;
        }
        setLinkError(null);
        setGame((prev) => ({
            ...prev,
            links: [...prev.links, { name: cleanName, url: normalizedUrl }],
        }));
        setLinkName('');
        setLinkUrl('');
        toast.info(`Enlace "${cleanName}" añadido a la ficha.`, { title: 'Enlace agregado', duration: 3000 });
    };

    const handleRemoveLink = (index: number) => {
        setGame((prev) => ({ ...prev, links: prev.links.filter((_, i) => i !== index) }));
    };

    const handleResetForNewGame = () => {
        setReceipt(null);
        setSubmitError(null);
        setFieldErrors({});
        window.setTimeout(() => focusFieldById('add-game-title'), 50);
    };

    const handleSubmit = async (e: JSX.TargetedEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (isSubmitting) return;

        // Check pending half-filled store / link inputs so the user doesn't lose them silently
        let nextStoreError: string | null = null;
        let nextLinkError: string | null = null;
        let effectiveStores = [...game.stores];
        let effectiveLinks = [...game.links];

        if (storeName.trim() || storeUrl.trim()) {
            const normalizedStore = normalizeHttpUrl(storeUrl);
            if (storeName.trim() && normalizedStore) {
                effectiveStores = [...effectiveStores, { name: storeName.trim(), url: normalizedStore }];
            } else {
                nextStoreError = !storeName.trim() || !storeUrl.trim()
                    ? 'Tienes una tienda sin completar. Complétala y pulsa "Añadir tienda" o limpia los campos.'
                    : 'La URL de la tienda pendiente no es válida.';
            }
        }

        if (linkName.trim() || linkUrl.trim()) {
            const normalizedLink = normalizeHttpUrl(linkUrl);
            if (linkName.trim() && normalizedLink) {
                effectiveLinks = [...effectiveLinks, { name: linkName.trim(), url: normalizedLink }];
            } else {
                nextLinkError = !linkName.trim() || !linkUrl.trim()
                    ? 'Tienes un enlace sin completar. Complétalo y pulsa "Añadir enlace" o limpia los campos.'
                    : 'La URL del enlace pendiente no es válida.';
            }
        }

        const nextErrors = validateGameForm(game);
        setStoreError(nextStoreError);
        setLinkError(nextLinkError);

        const invalidKeys = Object.keys(nextErrors) as FieldName[];
        if (invalidKeys.length > 0 || nextStoreError || nextLinkError) {
            setFieldErrors(nextErrors);
            setReceipt(null);

            const missingLabels = invalidKeys.map((key) => FIELD_META[key].label);
            if (nextStoreError) missingLabels.push('Tienda pendiente');
            if (nextLinkError) missingLabels.push('Enlace pendiente');

            const summaryMsg =
                invalidKeys.length > 0
                    ? `Por favor, revisa los siguientes campos: ${missingLabels.join(', ')}.`
                    : nextStoreError || nextLinkError || 'Revisa los datos del formulario antes de enviar.';

            setSubmitError(summaryMsg);
            toast.warning(summaryMsg, {
                title: 'Faltan requisitos obligatorios',
                action: invalidKeys[0]
                    ? {
                          label: `Ir a ${FIELD_META[invalidKeys[0]].label}`,
                          onClick: () => focusFieldById(FIELD_META[invalidKeys[0]].id),
                      }
                    : undefined,
            });
            window.setTimeout(() => errorSummaryRef.current?.focus(), 0);
            return;
        }

        setFieldErrors({});
        setSubmitError(null);
        setReceipt(null);
        setIsSubmitting(true);

        const normalizedImageUrl = game.imageUrl.trim() ? normalizeHttpUrl(game.imageUrl) || game.imageUrl.trim() : '';
        const normalizedPressKitUrl = game.pressKitUrl?.trim()
            ? normalizeHttpUrl(game.pressKitUrl) || game.pressKitUrl.trim()
            : '';

        const submittedTitle = game.title.trim();
        const slug = generateSlug(submittedTitle);
        const gameToSubmit: Omit<Game, 'id'> = {
            ...game,
            title: submittedTitle,
            description: game.description.trim(),
            imageUrl: normalizedImageUrl,
            pressKitUrl: normalizedPressKitUrl,
            stores: effectiveStores,
            links: effectiveLinks,
        };
        const gameWithSlug = { ...gameToSubmit, slug, id: Date.now() };

        const allLinks = [
            ...effectiveStores.map((s) => s.url),
            ...effectiveLinks.map((l) => l.url),
        ]
            .filter(Boolean)
            .join(' | ');

        const catalogPayload = {
            title: submittedTitle,
            platforms: game.platform.join(', '),
            genres: game.genre.join(', '),
            developers: game.developers.join(', '),
            publishers: game.publishers.join(', ') || game.developers.join(', '),
            releaseDate: game.releaseDate.trim(),
            lastUpdateDate: '',
            status: game.status,
            storesLabel: effectiveStores.map((s) => s.name).join(' | '),
            links: allLinks,
            presskit: normalizedPressKitUrl,
            pitch: game.pitch?.trim() || '',
            funding: game.funding?.trim() || 'No aplica',
            engine: game.engine.trim(),
            origin: '',
            languages: game.languages.join(', '),
            featured: false,
            featuredReason: '',
            steamAppId: '',
            googleAppId: '',
            directLink: '',
            storeUrls: {
                steam: '',
                gog: '',
                itch: '',
                nintendo: '',
                playstation: '',
                microsoft: '',
                playStore: '',
                appStore: '',
                meta: '',
                external: '',
            },
            heroUrl: game.imageHero?.trim() || normalizedImageUrl,
            coverUrl: game.imageCover?.trim() || normalizedImageUrl,
            miniImageUrl: normalizedImageUrl,
            trailerUrl: '',
            screenshots: '',
            description: game.description.trim(),
            uid: '',
        };

        try {
            let mode: 'online' | 'offline' = 'online';
            let confirmationMessage: string;

            if (connection && isConnected) {
                await connection.reducers.submitGameProposal({
                    targetSheet: 'main',
                    payloadJson: JSON.stringify(catalogPayload),
                    source: 'web_form',
                });
                confirmationMessage =
                    `¡"${submittedTitle}" fue enviado a la bandeja de moderación de Venezuela Juega! Un moderador revisará y publicará tu ficha pronto.`;
                toast.success(confirmationMessage, {
                    title: '¡Juego enviado con éxito!',
                    duration: 6000,
                    action: {
                        label: 'Ir al catálogo',
                        onClick: onNavigateToCatalog,
                    },
                });
            } else {
                mode = 'offline';
                const stored = localStorage.getItem('vj_pending_games');
                const pendingGames: Game[] = stored ? JSON.parse(stored) : [];
                pendingGames.push(gameWithSlug as Game);
                localStorage.setItem('vj_pending_games', JSON.stringify(pendingGames));
                confirmationMessage =
                    `Sin conexión al servidor en este momento: guardamos "${submittedTitle}" como borrador local en este navegador.`;
                toast.warning(confirmationMessage, {
                    title: 'Borrador guardado localmente',
                    duration: 6500,
                });
            }

            onAddNewGame(gameToSubmit);
            setReceipt({
                title: submittedTitle,
                mode,
                message: confirmationMessage,
            });
            setGame(initialGameState);
            setRawArrays({ developers: '', publishers: '', genre: '', platform: '', languages: '' });
            setLinkName('');
            setLinkUrl('');
            setLinkError(null);
            setStoreName('');
            setStoreUrl('');
            setStoreError(null);
            setImagePreviewError(false);

            window.scrollTo({ top: 0, behavior: 'smooth' });
            window.setTimeout(() => successCardRef.current?.focus(), 120);
        } catch (err) {
            console.error('Error guardando juego:', err);
            const cleanErr = formatFormErrorMessage(
                err,
                'Error al enviar la propuesta. Inténtalo de nuevo.'
            );
            setSubmitError(cleanErr);
            toast.error(cleanErr, {
                title: 'No se pudo enviar el juego',
            });
            window.setTimeout(() => errorSummaryRef.current?.focus(), 0);
        } finally {
            setIsSubmitting(false);
        }
    };

    const validImagePreviewUrl =
        game.imageUrl.trim() && !fieldErrors.imageUrl ? normalizeHttpUrl(game.imageUrl) : null;
    const errorEntries = (Object.keys(fieldErrors) as FieldName[]).filter((k) => Boolean(fieldErrors[k]));

    return (
        <PageLayout>
            {/* Header & Moderation Context */}
            <header className="mb-8 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-vj-pill border border-vj-yellow/35 bg-vj-yellow/10 text-vj-yellow text-xs font-black uppercase tracking-wider">
                        <FontAwesomeIcon icon={faGamepad} className="text-xs" aria-hidden="true" />
                        <span>Aporte al catálogo</span>
                    </span>

                    <span
                        className={`inline-flex items-center gap-2 px-3 py-1 rounded-vj-pill border text-xs font-bold ${
                            isConnected
                                ? 'border-vj-lime/35 bg-vj-lime/10 text-vj-lime'
                                : 'border-vj-yellow/40 bg-vj-yellow/10 text-vj-yellow'
                        }`}
                    >
                        <FontAwesomeIcon icon={faWifi} className="text-[11px]" aria-hidden="true" />
                        <span>
                            {isConnected
                                ? 'Conectado · Envío directo a moderación'
                                : 'Sin conexión · Se guardará borrador local'}
                        </span>
                    </span>
                </div>

                <div>
                    <h1 className="text-[length:var(--vj-text-display)] font-black text-vj-text leading-[1.08] tracking-tight text-balance">
                        Añadir nuevo juego
                    </h1>
                    <p className="text-sm sm:text-base text-vj-text-soft mt-2 max-w-2xl leading-relaxed">
                        Comparte un videojuego venezolano con la comunidad. Tu envío pasará por nuestra bandeja de moderación antes de aparecer en el catálogo público.
                    </p>
                    <p className="text-xs text-vj-muted mt-2">
                        Los campos marcados con{' '}
                        <span className="text-vj-yellow font-black" aria-hidden="true">*</span>{' '}
                        son obligatorios. El resto ayuda a que tu ficha destaque mejor.
                    </p>
                </div>
            </header>

            {/* Celebratory Confirmation Card */}
            {receipt && (
                <div
                    ref={successCardRef}
                    role="status"
                    tabIndex={-1}
                    data-testid="add-game-confirmation"
                    className={`rounded-vj border p-5 sm:p-6 mb-8 shadow-xl animate-fade-in-fast focus:outline-none focus-visible:ring-2 ${
                        receipt.mode === 'online'
                            ? 'border-vj-lime/50 bg-vj-lime/10 focus-visible:ring-vj-lime/40'
                            : 'border-vj-yellow/50 bg-vj-yellow/10 focus-visible:ring-vj-yellow/40'
                    }`}
                >
                    <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                        <span
                            className={`w-11 h-11 rounded-vj-sm border flex items-center justify-center shrink-0 ${
                                receipt.mode === 'online'
                                    ? 'bg-vj-lime/20 border-vj-lime/40 text-vj-lime'
                                    : 'bg-vj-yellow/20 border-vj-yellow/40 text-vj-yellow'
                            }`}
                            aria-hidden="true"
                        >
                            <FontAwesomeIcon
                                icon={receipt.mode === 'online' ? faCheckCircle : faTriangleExclamation}
                                className="text-lg"
                            />
                        </span>
                        <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2
                                    className={`text-base sm:text-lg font-black ${
                                        receipt.mode === 'online' ? 'text-vj-lime' : 'text-vj-yellow'
                                    }`}
                                >
                                    {receipt.mode === 'online'
                                        ? '¡Juego enviado a moderación!'
                                        : 'Borrador guardado localmente'}
                                </h2>
                                <span
                                    className={`px-2 py-0.5 rounded-vj-sm text-[11px] font-black uppercase tracking-wider border ${
                                        receipt.mode === 'online'
                                            ? 'border-vj-lime/40 bg-vj-lime/15 text-vj-lime'
                                            : 'border-vj-yellow/40 bg-vj-yellow/15 text-vj-yellow'
                                    }`}
                                >
                                    {receipt.mode === 'online' ? 'Pendiente de revisión' : 'Modo sin conexión'}
                                </span>
                            </div>
                            <p className="text-sm text-vj-text leading-relaxed">
                                {receipt.message}
                            </p>
                            <div className="flex flex-wrap items-center gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={onNavigateToCatalog}
                                    className="min-h-[40px] px-4 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider transition-colors cursor-pointer"
                                >
                                    Explorar catálogo
                                </button>
                                <button
                                    type="button"
                                    onClick={handleResetForNewGame}
                                    className="min-h-[40px] px-4 rounded-vj-sm border border-vj-border bg-vj-surface hover:border-vj-text text-vj-text font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                                >
                                    Enviar otro juego
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Accessible Error Summary with Quick-Jump Links */}
            {submitError && (
                <div
                    ref={errorSummaryRef}
                    role="alert"
                    tabIndex={-1}
                    data-testid="add-game-error-summary"
                    className="rounded-vj border border-vj-red/60 bg-vj-red/15 text-[#FF8A95] p-4 sm:p-5 shadow-lg mb-8 animate-fade-in-fast focus:outline-none focus-visible:ring-2 focus-visible:ring-vj-red/50"
                >
                    <div className="flex items-start gap-3">
                        <FontAwesomeIcon
                            icon={faCircleExclamation}
                            className="text-base mt-0.5 shrink-0"
                            aria-hidden="true"
                        />
                        <div className="space-y-2 flex-1 min-w-0">
                            <p className="font-bold text-sm leading-snug">{submitError}</p>
                            {errorEntries.length > 0 && (
                                <ul className="flex flex-wrap gap-2 pt-1">
                                    {errorEntries.map((key) => (
                                        <li key={key}>
                                            <button
                                                type="button"
                                                onClick={() => focusFieldById(FIELD_META[key].id)}
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm border border-vj-red/45 bg-vj-bg-deep/50 hover:bg-vj-red/25 text-xs font-bold text-[#FFB3BA] transition-colors cursor-pointer"
                                            >
                                                <span>Corregir: {FIELD_META[key].label}</span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-8">
                <FormCard
                    step="01"
                    title="Información básica"
                    subtitle="Los datos esenciales para identificar y presentar tu videojuego en el catálogo."
                >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormInput
                            label="Título del Juego"
                            requiredMark
                            name="title"
                            value={game.title}
                            maxLength={TITLE_MAX_LENGTH}
                            placeholder="Ej. El Salto del Ángel"
                            counter={`${game.title.trim().length}/${TITLE_MAX_LENGTH}`}
                            hint="Entre 2 y 160 caracteres."
                            onInput={handleChange}
                            onBlur={() => handleFieldBlur('title')}
                            aria-required="true"
                            error={fieldErrors.title}
                        />
                        <FormSelect
                            label="Estado Actual"
                            name="status"
                            value={game.status}
                            hint="Etapa actual del desarrollo o publicación."
                            onInput={handleChange}
                        >
                            {Object.values(GameStatus).map((status) => (
                                <option key={status} value={status}>
                                    {status}
                                </option>
                            ))}
                        </FormSelect>
                    </div>
                    <FormTextarea
                        label="Descripción Corta"
                        requiredMark
                        name="description"
                        value={game.description}
                        placeholder="Cuenta de qué trata el juego, su género, historia o mecánicas principales..."
                        counter={`${game.description.trim().length} caracteres${
                            game.description.trim().length > DESCRIPTION_RECOMMENDED_MAX
                                ? ' (recomendado ≤ 600)'
                                : ''
                        }`}
                        hint="Resume tu juego en uno o dos párrafos claros para quienes visitan la ficha."
                        onInput={handleChange}
                        onBlur={() => handleFieldBlur('description')}
                        aria-required="true"
                        error={fieldErrors.description}
                    />
                    <FormTextarea
                        label="Pitch del Juego"
                        name="pitch"
                        value={game.pitch || ''}
                        placeholder="Una frase corta y memorable que resuma la esencia de tu juego."
                        hint="Opcional. Ideal para destacados y redes sociales."
                        onInput={handleChange}
                    />
                </FormCard>

                <FormCard
                    step="02"
                    title="Detalles de desarrollo"
                    subtitle="Información técnica y créditos. Separa múltiples valores con comas para generar etiquetas."
                >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <FormInput
                                label="Desarrolladores (separados por coma)"
                                name="developers"
                                value={rawArrays.developers}
                                placeholder="Ej. Estudio Arepa, María Pérez"
                                onInput={handleArrayChange}
                            />
                            <TagPreviewList items={game.developers} />
                        </div>
                        <div>
                            <FormInput
                                label="Distribuidores (separados por coma)"
                                name="publishers"
                                value={rawArrays.publishers}
                                placeholder="Si es autopublicado, puedes dejarlo vacío"
                                onInput={handleArrayChange}
                            />
                            <TagPreviewList items={game.publishers} />
                        </div>
                        <div>
                            <FormInput
                                label="Géneros (separados por coma)"
                                name="genre"
                                value={rawArrays.genre}
                                placeholder="Ej. Acción, Plataformas, Roguelike"
                                onInput={handleArrayChange}
                            />
                            <TagPreviewList items={game.genre} />
                        </div>
                        <div>
                            <FormInput
                                label="Plataformas (separadas por coma)"
                                name="platform"
                                value={rawArrays.platform}
                                placeholder="Ej. Windows, Linux, Android, Web"
                                onInput={handleArrayChange}
                            />
                            <TagPreviewList items={game.platform} />
                        </div>
                        <FormInput
                            label="Motor de Juego"
                            name="engine"
                            value={game.engine}
                            placeholder="Ej. Godot, Unity, Unreal Engine, Phaser"
                            onInput={handleChange}
                        />
                        <div>
                            <FormInput
                                label="Idiomas (separados por coma)"
                                name="languages"
                                value={rawArrays.languages}
                                placeholder="Ej. Español, Inglés"
                                onInput={handleArrayChange}
                            />
                            <TagPreviewList items={game.languages} />
                        </div>
                        <FormInput
                            label="Fecha de Lanzamiento (texto)"
                            name="releaseDate"
                            value={game.releaseDate}
                            placeholder="Ej. 2026, Q4 2026, 15/08/2025"
                            onInput={handleChange}
                        />
                        <FormInput
                            label="Financiamiento"
                            name="funding"
                            value={game.funding || ''}
                            placeholder="Ej. Independiente, Crowdfunding, Publisher"
                            onInput={handleChange}
                        />
                    </div>
                </FormCard>

                <FormCard
                    step="03"
                    title="Enlaces y multimedia"
                    subtitle="Portada, presskit, tiendas donde jugarlo o comprarlo y redes oficiales."
                >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormInput
                            label="URL de la Imagen Principal"
                            name="imageUrl"
                            type="url"
                            value={game.imageUrl}
                            placeholder="https://ejemplo.com/portada.jpg"
                            hint="Enlace directo a la portada o banner del juego (PNG, JPG o WebP)."
                            onInput={handleChange}
                            onBlur={() => handleFieldBlur('imageUrl')}
                            error={fieldErrors.imageUrl}
                        />
                        <FormInput
                            label="URL del Presskit"
                            name="pressKitUrl"
                            type="url"
                            value={game.pressKitUrl || ''}
                            placeholder="https://estudio.ve/presskit"
                            hint="Carpeta de prensa, Google Drive o sitio web con assets."
                            onInput={handleChange}
                            onBlur={() => handleFieldBlur('pressKitUrl')}
                            error={fieldErrors.pressKitUrl}
                        />
                    </div>

                    {validImagePreviewUrl && (
                        <div className="rounded-vj-sm border border-vj-border/70 bg-vj-surface-2/60 p-3 flex items-center gap-4">
                            {!imagePreviewError ? (
                                <img
                                    src={validImagePreviewUrl}
                                    alt="Vista previa de la portada"
                                    onError={() => setImagePreviewError(true)}
                                    className="w-24 h-14 rounded-vj-sm object-cover border border-vj-border shrink-0 bg-vj-bg-deep"
                                />
                            ) : (
                                <div className="w-24 h-14 rounded-vj-sm border border-vj-yellow/40 bg-vj-yellow/10 text-vj-yellow text-[11px] font-bold flex items-center justify-center text-center px-2 shrink-0">
                                    No se pudo cargar
                                </div>
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-vj-text">
                                    {imagePreviewError
                                        ? 'No pudimos previsualizar esta imagen'
                                        : 'Vista previa de portada'}
                                </p>
                                <p className="text-xs text-vj-muted truncate">
                                    {imagePreviewError
                                        ? 'Verifica que sea un enlace directo y público a la imagen.'
                                        : validImagePreviewUrl}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Stores Subsection */}
                    <div className="pt-2 border-t border-vj-border/40">
                        <div className="flex items-center justify-between gap-2 mb-2 mt-2">
                            <h3 className="text-base font-black text-vj-text flex items-center gap-2">
                                <FontAwesomeIcon icon={faStore} className="text-xs text-vj-cyan" aria-hidden="true" />
                                <span>Tiendas</span>
                            </h3>
                            {game.stores.length > 0 && (
                                <span className="text-xs font-bold text-vj-muted tabular-nums">
                                    {game.stores.length} añadida{game.stores.length === 1 ? '' : 's'}
                                </span>
                            )}
                        </div>
                        {game.stores.length > 0 && (
                            <div className="space-y-2 mb-4">
                                {game.stores.map((store, index) => (
                                    <div
                                        key={`${store.name}-${index}`}
                                        className="flex items-center gap-3 bg-vj-surface-2 p-3 rounded-vj-sm border border-vj-border"
                                    >
                                        <span className="flex-1 text-vj-text text-sm truncate">
                                            <strong className="text-vj-cyan">{store.name}:</strong> {store.url}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveStore(index)}
                                            aria-label={`Eliminar tienda ${store.name || index + 1}`}
                                            className="w-11 h-11 shrink-0 rounded-vj-sm border border-vj-red/40 bg-vj-red/10 text-[#FF8A95] hover:bg-vj-red hover:text-vj-ink flex items-center justify-center transition-colors cursor-pointer"
                                        >
                                            <span aria-hidden="true">
                                                <CloseIcon />
                                            </span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        <div className="flex flex-col md:flex-row items-stretch md:items-end gap-4 mt-2">
                            <FormInput
                                id="add-game-store-name"
                                label="Nombre de Tienda"
                                placeholder="Ej. Steam, itch.io, Google Play"
                                value={storeName}
                                onInput={(e) => {
                                    setStoreName(e.currentTarget.value);
                                    if (storeError) setStoreError(null);
                                }}
                            />
                            <FormInput
                                id="add-game-store-url"
                                label="URL de Tienda"
                                type="url"
                                placeholder="https://store.steampowered.com/app/..."
                                value={storeUrl}
                                onInput={(e) => {
                                    setStoreUrl(e.currentTarget.value);
                                    if (storeError) setStoreError(null);
                                }}
                            />
                            <button
                                type="button"
                                onClick={handleAddStore}
                                className="min-h-[44px] px-5 rounded-vj-sm bg-vj-cyan hover:bg-vj-cyan/90 text-vj-ink font-black text-xs uppercase tracking-wider shrink-0 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                                <span>Añadir tienda</span>
                            </button>
                        </div>
                        {storeError && (
                            <p role="alert" className="flex items-center gap-1.5 text-xs font-bold text-[#FF8A95] mt-2">
                                <FontAwesomeIcon icon={faCircleExclamation} className="text-[11px] shrink-0" aria-hidden="true" />
                                <span>{storeError}</span>
                            </p>
                        )}
                    </div>

                    {/* Links Subsection */}
                    <div className="pt-4 border-t border-vj-border/40">
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <h3 className="text-base font-black text-vj-text flex items-center gap-2">
                                <FontAwesomeIcon icon={faLink} className="text-xs text-vj-cyan" aria-hidden="true" />
                                <span>Enlaces y redes</span>
                            </h3>
                            {game.links.length > 0 && (
                                <span className="text-xs font-bold text-vj-muted tabular-nums">
                                    {game.links.length} añadido{game.links.length === 1 ? '' : 's'}
                                </span>
                            )}
                        </div>
                        {game.links.length > 0 && (
                            <div className="space-y-2 mb-4">
                                {game.links.map((link, index) => (
                                    <div
                                        key={`${link.name}-${index}`}
                                        className="flex items-center gap-3 bg-vj-surface-2 p-3 rounded-vj-sm border border-vj-border"
                                    >
                                        <span className="flex-1 text-vj-text text-sm truncate">
                                            <strong className="text-vj-cyan">{link.name}:</strong> {link.url}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveLink(index)}
                                            aria-label={`Eliminar enlace ${link.name || index + 1}`}
                                            className="w-11 h-11 shrink-0 rounded-vj-sm border border-vj-red/40 bg-vj-red/10 text-[#FF8A95] hover:bg-vj-red hover:text-vj-ink flex items-center justify-center transition-colors cursor-pointer"
                                        >
                                            <span aria-hidden="true">
                                                <CloseIcon />
                                            </span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        <div className="flex flex-col md:flex-row items-stretch md:items-end gap-4 mt-2">
                            <FormInput
                                id="add-game-link-name"
                                label="Nombre del Enlace"
                                placeholder="Ej. Sitio Web, Instagram, Discord, Tráiler"
                                value={linkName}
                                onInput={(e) => {
                                    setLinkName(e.currentTarget.value);
                                    if (linkError) setLinkError(null);
                                }}
                            />
                            <FormInput
                                id="add-game-link-url"
                                label="URL del Enlace"
                                type="url"
                                placeholder="https://instagram.com/tu-estudio"
                                value={linkUrl}
                                onInput={(e) => {
                                    setLinkUrl(e.currentTarget.value);
                                    if (linkError) setLinkError(null);
                                }}
                            />
                            <button
                                type="button"
                                onClick={handleAddLink}
                                className="min-h-[44px] px-5 rounded-vj-sm bg-vj-cyan hover:bg-vj-cyan/90 text-vj-ink font-black text-xs uppercase tracking-wider shrink-0 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                                <span>Añadir enlace</span>
                            </button>
                        </div>
                        {linkError && (
                            <p role="alert" className="flex items-center gap-1.5 text-xs font-bold text-[#FF8A95] mt-2">
                                <FontAwesomeIcon icon={faCircleExclamation} className="text-[11px] shrink-0" aria-hidden="true" />
                                <span>{linkError}</span>
                            </p>
                        )}
                    </div>
                </FormCard>

                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-4 pt-2 pb-12">
                    <p className="text-xs text-vj-muted">
                        Al enviar, confirmas que la información compartida corresponde a un proyecto venezolano.
                    </p>
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onNavigateToCatalog}
                            className="min-h-[44px] px-5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-text text-vj-text font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="min-h-[44px] px-6 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            <FontAwesomeIcon
                                icon={isSubmitting ? faSpinner : faCloudArrowUp}
                                className={isSubmitting ? 'animate-spin' : ''}
                                aria-hidden="true"
                            />
                            <span>{isSubmitting ? 'Enviando a moderación...' : 'Enviar para Moderación'}</span>
                        </button>
                    </div>
                </div>
            </form>
        </PageLayout>
    );
};

export default AddGamePage;

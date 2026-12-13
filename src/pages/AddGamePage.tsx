import { useRef, useState } from 'preact/hooks';
import { ComponentChildren, ComponentProps } from 'preact';
import { JSX } from 'preact/jsx-runtime';
import { Game, GameStatus } from "@/types";
import CloseIcon from '@/common/components/icons/CloseIcon';
import { AddGamePageProps } from "@/types";
import { PageLayout } from '@/components';
import { generateSlug } from '@/utils';
import { useSpacetimeDB } from '@/spacetimedb/connection';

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

interface FormCardProps {
    title: string;
    children: ComponentChildren;
}

const FormCard = ({ title, children }: FormCardProps) => (
    <section className="bg-vj-surface shadow-xl border border-vj-border/60 rounded-vj p-6 sm:p-8 mb-8">
        <h2 className="text-[length:var(--vj-text-h3)] font-black text-vj-text border-l-4 border-vj-yellow pl-3 mb-6">
            {title}
        </h2>
        <div className="space-y-4">{children}</div>
    </section>
);

type FormInputProps = { label: string; error?: string } & ComponentProps<'input'>;

const FormInput = ({ label, error, id, name, ...props }: FormInputProps) => {
    const fieldId = id || (name ? `add-game-${name}` : undefined);
    const errorId = fieldId && error ? `${fieldId}-error` : undefined;
    return (
        <div className="w-full">
            <label htmlFor={fieldId} className="block text-sm font-bold text-vj-text-soft mb-1.5">
                {label}
            </label>
            <input
                {...props}
                id={fieldId}
                name={name}
                aria-invalid={Boolean(error)}
                aria-describedby={errorId}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-vj-sm bg-vj-surface-2 border text-vj-text text-sm placeholder:text-vj-muted transition-colors duration-200 ${
                    error ? 'border-vj-red focus:border-vj-red' : 'border-vj-border focus:border-vj-cyan'
                }`}
            />
            {error && errorId && (
                <p id={errorId} className="text-xs font-bold text-[#FF8A95] mt-1.5">
                    {error}
                </p>
            )}
        </div>
    );
};

type FormTextareaProps = { label: string; error?: string } & ComponentProps<'textarea'>;

const FormTextarea = ({ label, error, id, name, ...props }: FormTextareaProps) => {
    const fieldId = id || (name ? `add-game-${name}` : undefined);
    const errorId = fieldId && error ? `${fieldId}-error` : undefined;
    return (
        <div className="w-full">
            <label htmlFor={fieldId} className="block text-sm font-bold text-vj-text-soft mb-1.5">
                {label}
            </label>
            <textarea
                {...props}
                id={fieldId}
                name={name}
                aria-invalid={Boolean(error)}
                aria-describedby={errorId}
                className={`w-full min-h-[110px] px-3.5 py-2.5 rounded-vj-sm bg-vj-surface-2 border text-vj-text text-sm placeholder:text-vj-muted transition-colors duration-200 ${
                    error ? 'border-vj-red focus:border-vj-red' : 'border-vj-border focus:border-vj-cyan'
                }`}
            />
            {error && errorId && (
                <p id={errorId} className="text-xs font-bold text-[#FF8A95] mt-1.5">
                    {error}
                </p>
            )}
        </div>
    );
};

type FormSelectProps = { label: string } & ComponentProps<'select'>;

const FormSelect = ({ label, children, id, name, ...props }: FormSelectProps) => {
    const fieldId = id || (name ? `add-game-${name}` : undefined);
    return (
        <div className="w-full">
            <label htmlFor={fieldId} className="block text-sm font-bold text-vj-text-soft mb-1.5">
                {label}
            </label>
            <select
                {...props}
                id={fieldId}
                name={name}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text text-sm focus:border-vj-cyan transition-colors duration-200"
            >
                {children}
            </select>
        </div>
    );
};

const AddGamePage = ({ onAddNewGame, onNavigateToCatalog }: AddGamePageProps) => {
    const { connection, isConnected } = useSpacetimeDB();
    const errorSummaryRef = useRef<HTMLDivElement>(null);
    const [game, setGame] = useState(initialGameState);
    const [linkName, setLinkName] = useState('');
    const [linkUrl, setLinkUrl] = useState('');
    const [storeName, setStoreName] = useState('');
    const [storeUrl, setStoreUrl] = useState('');
    const [rawArrays, setRawArrays] = useState<Record<string, string>>({
        developers: '',
        publishers: '',
        genre: '',
        platform: '',
        languages: '',
    });
    const [fieldErrors, setFieldErrors] = useState<{ title?: string; description?: string; imageUrl?: string }>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitMessage, setSubmitMessage] = useState<string | null>(null);
    const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');

    const handleChange = (e: JSX.TargetedEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.currentTarget;
        setGame(prev => ({ ...prev, [name]: value }));
        if (name in fieldErrors && value.trim()) {
            setFieldErrors(prev => ({ ...prev, [name]: undefined }));
        }
    };

    const handleArrayChange = (e: JSX.TargetedEvent<HTMLInputElement>) => {
        const { name, value } = e.currentTarget;
        setRawArrays(prev => ({ ...prev, [name]: value }));
        setGame(prev => ({ ...prev, [name]: value.split(',').map(s => s.trim()).filter(Boolean) }));
    };

    const handleAddLink = () => {
        if (linkName && linkUrl) {
            setGame(prev => ({ ...prev, links: [...prev.links, { name: linkName, url: linkUrl }] }));
            setLinkName('');
            setLinkUrl('');
        }
    };

    const handleRemoveLink = (index: number) => {
        setGame(prev => ({...prev, links: prev.links.filter((_, i) => i !== index)}));
    };

    const handleAddStore = () => {
        if (storeName && storeUrl) {
            setGame(prev => ({ ...prev, stores: [...prev.stores, { name: storeName, url: storeUrl }] }));
            setStoreName('');
            setStoreUrl('');
        }
    };

    const handleRemoveStore = (index: number) => {
        setGame(prev => ({...prev, stores: prev.stores.filter((_, i) => i !== index)}));
    };

    const handleSubmit = async (e: JSX.TargetedEvent<HTMLFormElement>) => {
        e.preventDefault();
        const nextErrors: { title?: string; description?: string; imageUrl?: string } = {};
        if (!game.title.trim()) nextErrors.title = 'El título del juego es obligatorio.';
        if (!game.description.trim()) nextErrors.description = 'La descripción corta es obligatoria.';

        if (Object.keys(nextErrors).length > 0) {
            setFieldErrors(nextErrors);
            setSubmitMessage('Por favor, completa al menos el Título y la Descripción.');
            setSubmitStatus('error');
            setTimeout(() => errorSummaryRef.current?.focus(), 0);
            return;
        }

        setFieldErrors({});
        setIsSubmitting(true);
        setSubmitMessage(null);

        const slug = generateSlug(game.title);
        const gameWithSlug = { ...game, slug, id: Date.now() };

        const allLinks = [
            ...game.stores.map((s) => s.url),
            ...game.links.map((l) => l.url),
        ]
            .filter(Boolean)
            .join(' | ');

        const catalogPayload = {
            title: game.title.trim(),
            platforms: game.platform.join(', '),
            genres: game.genre.join(', '),
            developers: game.developers.join(', '),
            publishers: game.publishers.join(', ') || game.developers.join(', '),
            releaseDate: game.releaseDate.trim(),
            lastUpdateDate: '',
            status: game.status,
            storesLabel: game.stores.map((s) => s.name).join(' | '),
            links: allLinks,
            presskit: game.pressKitUrl?.trim() || '',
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
            heroUrl: game.imageHero?.trim() || game.imageUrl.trim(),
            coverUrl: game.imageCover?.trim() || game.imageUrl.trim(),
            miniImageUrl: game.imageUrl.trim(),
            trailerUrl: '',
            screenshots: '',
            description: game.description.trim(),
            uid: '',
        };

        try {
            if (connection && isConnected) {
                await connection.reducers.submitGameProposal({
                    targetSheet: 'main',
                    payloadJson: JSON.stringify(catalogPayload),
                    source: 'web_form',
                });
                setSubmitMessage('¡Juego enviado a la bandeja de moderación de Venezuela Juega! Un moderador revisará y publicará tu ficha pronto.');
            } else {
                // Respaldo offline en localStorage si aún no se estableció conexión con SpacetimeDB
                const stored = localStorage.getItem('vj_pending_games');
                const pendingGames: Game[] = stored ? JSON.parse(stored) : [];
                pendingGames.push(gameWithSlug as Game);
                localStorage.setItem('vj_pending_games', JSON.stringify(pendingGames));
                setSubmitMessage('Sin conexión al servidor en este momento: tu borrador se guardó localmente.');
            }

            onAddNewGame(game);
            setSubmitStatus('success');
            setGame(initialGameState);
            setRawArrays({ developers: '', publishers: '', genre: '', platform: '', languages: '' });
            setLinkName('');
            setLinkUrl('');
            setStoreName('');
            setStoreUrl('');

            setTimeout(() => setSubmitStatus('idle'), 6000);
        } catch (err) {
            console.error('Error guardando juego:', err);
            setSubmitMessage(err instanceof Error ? err.message : 'Error al enviar la propuesta. Inténtalo de nuevo.');
            setSubmitStatus('error');
            setTimeout(() => errorSummaryRef.current?.focus(), 0);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <PageLayout>
            {submitStatus === 'success' && (
                <div
                    role="status"
                    className="rounded-vj border border-vj-lime/50 bg-vj-lime/15 text-vj-lime p-4 font-bold text-sm shadow-lg mb-6 animate-in fade-in slide-in-from-top-4 duration-300"
                >
                    <span>{submitMessage || '¡Juego enviado exitosamente! Tu envío está pendiente de moderación.'}</span>
                </div>
            )}
            {submitStatus === 'error' && (
                <div
                    ref={errorSummaryRef}
                    role="alert"
                    tabIndex={-1}
                    className="rounded-vj border border-vj-red/60 bg-vj-red/15 text-[#FF8A95] p-4 font-bold text-sm shadow-lg mb-6 animate-in fade-in slide-in-from-top-4 duration-300"
                >
                    <span>{submitMessage || 'Error al enviar el juego. Inténtalo de nuevo.'}</span>
                </div>
            )}
            <h1 className="text-[length:var(--vj-text-display)] font-black text-vj-text leading-[1.08] tracking-tight mb-6 text-balance">
                Añadir nuevo juego
            </h1>
            <form onSubmit={handleSubmit} noValidate className="space-y-8">
                <FormCard title="Información básica">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormInput
                            label="Título del Juego *"
                            name="title"
                            value={game.title}
                            onInput={handleChange}
                            aria-required="true"
                            error={fieldErrors.title}
                        />
                        <FormSelect label="Estado Actual" name="status" value={game.status} onInput={handleChange}>
                            {Object.values(GameStatus).map(status => (
                                <option key={status} value={status}>{status}</option>
                            ))}
                        </FormSelect>
                    </div>
                    <FormTextarea
                        label="Descripción Corta *"
                        name="description"
                        value={game.description}
                        onInput={handleChange}
                        aria-required="true"
                        error={fieldErrors.description}
                    />
                    <FormTextarea label="Pitch del Juego" name="pitch" value={game.pitch || ''} onInput={handleChange} />
                </FormCard>

                <FormCard title="Detalles de desarrollo">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormInput label="Desarrolladores (separados por coma)" name="developers" value={rawArrays.developers} onInput={handleArrayChange} />
                        <FormInput label="Distribuidores (separados por coma)" name="publishers" value={rawArrays.publishers} onInput={handleArrayChange} />
                        <FormInput label="Géneros (separados por coma)" name="genre" value={rawArrays.genre} onInput={handleArrayChange} />
                        <FormInput label="Plataformas (separadas por coma)" name="platform" value={rawArrays.platform} onInput={handleArrayChange} />
                        <FormInput label="Motor de Juego" name="engine" value={game.engine} onInput={handleChange} />
                        <FormInput label="Idiomas (separados por coma)" name="languages" value={rawArrays.languages} onInput={handleArrayChange} />
                        <FormInput label="Fecha de Lanzamiento (texto)" name="releaseDate" value={game.releaseDate} onInput={handleChange} />
                        <FormInput label="Financiamiento" name="funding" value={game.funding || ''} onInput={handleChange} />
                    </div>
                </FormCard>

                <FormCard title="Enlaces y multimedia">
                    <FormInput label="URL de la Imagen Principal" name="imageUrl" value={game.imageUrl} onInput={handleChange} />
                    <FormInput label="URL del Presskit" name="pressKitUrl" value={game.pressKitUrl || ''} onInput={handleChange} />

                    <div>
                        <h3 className="text-lg font-bold text-vj-text mb-2 mt-4">Tiendas</h3>
                        <div className="space-y-2 mb-4">
                            {game.stores.map((store, index) => (
                                <div key={index} className="flex items-center gap-3 bg-vj-surface-2 p-3 rounded-vj-sm border border-vj-border">
                                    <span className="flex-1 text-vj-text text-sm truncate">{store.name}: {store.url}</span>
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
                        <div className="flex flex-col md:flex-row items-end gap-4 mt-2">
                            <FormInput id="add-game-store-name" label="Nombre de Tienda" value={storeName} onInput={(e) => setStoreName(e.currentTarget.value)} />
                            <FormInput id="add-game-store-url" label="URL de Tienda" value={storeUrl} onInput={(e) => setStoreUrl(e.currentTarget.value)} />
                            <button
                                type="button"
                                onClick={handleAddStore}
                                className="min-h-[44px] px-5 rounded-vj-sm bg-vj-cyan hover:bg-vj-cyan/90 text-vj-ink font-black text-xs uppercase tracking-wider shrink-0 transition-colors cursor-pointer"
                            >
                                Añadir tienda
                            </button>
                        </div>
                    </div>

                    <div className="mt-6">
                        <h3 className="text-lg font-bold text-vj-text mb-2">Enlaces y redes</h3>
                        <div className="space-y-2 mb-4">
                            {game.links.map((link, index) => (
                                <div key={index} className="flex items-center gap-3 bg-vj-surface-2 p-3 rounded-vj-sm border border-vj-border">
                                    <span className="flex-1 text-vj-text text-sm truncate">{link.name}: {link.url}</span>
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
                        <div className="flex flex-col md:flex-row items-end gap-4 mt-2">
                            <FormInput id="add-game-link-name" label="Nombre del Enlace" value={linkName} onInput={(e) => setLinkName(e.currentTarget.value)} />
                            <FormInput id="add-game-link-url" label="URL del Enlace" value={linkUrl} onInput={(e) => setLinkUrl(e.currentTarget.value)} />
                            <button
                                type="button"
                                onClick={handleAddLink}
                                className="min-h-[44px] px-5 rounded-vj-sm bg-vj-cyan hover:bg-vj-cyan/90 text-vj-ink font-black text-xs uppercase tracking-wider shrink-0 transition-colors cursor-pointer"
                            >
                                Añadir enlace
                            </button>
                        </div>
                    </div>
                </FormCard>

                <div className="flex justify-end gap-4 mb-12">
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
                        className="min-h-[44px] px-6 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {isSubmitting ? 'Enviando a moderación...' : 'Enviar para Moderación'}
                    </button>
                </div>
            </form>
        </PageLayout>
    );
};

export default AddGamePage;
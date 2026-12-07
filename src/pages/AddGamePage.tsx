import { useState } from 'preact/hooks';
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
    <div className="card bg-base-200 shadow-xl border border-surface-700 mb-8">
        <div className="card-body">
            <h3 className="card-title text-primary border-l-4 border-primary pl-3 mb-2">{title}</h3>
            <div className="space-y-4">{children}</div>
        </div>
    </div>
);

type FormInputProps = { label: string } & ComponentProps<'input'>;

const FormInput = ({ label, ...props }: FormInputProps) => (
    <label className="form-control w-full">
        <div className="label">
            <span className="label-text font-medium">{label}</span>
        </div>
        <input
            {...props}
            className="input input-bordered w-full focus:input-primary transition-colors duration-300"
        />
    </label>
);

type FormTextareaProps = { label: string } & ComponentProps<'textarea'>;

const FormTextarea = ({ label, ...props }: FormTextareaProps) => (
    <label className="form-control w-full">
        <div className="label">
            <span className="label-text font-medium">{label}</span>
        </div>
        <textarea
            {...props}
            className="textarea textarea-bordered w-full focus:textarea-primary transition-colors duration-300 min-h-[100px]"
        ></textarea>
    </label>
);

type FormSelectProps = { label: string } & ComponentProps<'select'>;

const FormSelect = ({ label, children, ...props }: FormSelectProps) => (
    <label className="form-control w-full">
        <div className="label">
            <span className="label-text font-medium">{label}</span>
        </div>
        <select
            {...props}
            className="select select-bordered w-full focus:select-primary transition-colors duration-300"
        >
            {children}
        </select>
    </label>
);

const AddGamePage = ({ onAddNewGame, onNavigateToCatalog }: AddGamePageProps) => {
    const { connection, isConnected } = useSpacetimeDB();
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
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitMessage, setSubmitMessage] = useState<string | null>(null);
    const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');

    const handleChange = (e: JSX.TargetedEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.currentTarget;
        setGame(prev => ({ ...prev, [name]: value }));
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
        if (!game.title.trim() || !game.description.trim()) {
            setSubmitMessage('Por favor, completa al menos el Título y la Descripción.');
            setSubmitStatus('error');
            return;
        }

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
                setSubmitMessage('🎉 ¡Juego enviado a la bandeja de moderación de Venezuela Juega! Un moderador revisará y publicará tu ficha pronto.');
            } else {
                // Respaldo offline en localStorage si aún no se estableció conexión con SpacetimeDB
                const stored = localStorage.getItem('vj_pending_games');
                const pendingGames: Game[] = stored ? JSON.parse(stored) : [];
                pendingGames.push(gameWithSlug as Game);
                localStorage.setItem('vj_pending_games', JSON.stringify(pendingGames));
                setSubmitMessage('📦 Sin conexión al servidor en este momento: tu borrador se guardó localmente.');
            }

            onAddNewGame(game);
            setSubmitStatus('success');
            setGame(initialGameState);
            setLinkName('');
            setLinkUrl('');
            setStoreName('');
            setStoreUrl('');

            setTimeout(() => setSubmitStatus('idle'), 6000);
        } catch (err) {
            console.error('Error guardando juego:', err);
            setSubmitMessage(err instanceof Error ? err.message : 'Error al enviar la propuesta. Inténtalo de nuevo.');
            setSubmitStatus('error');
            setTimeout(() => setSubmitStatus('idle'), 6000);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <PageLayout>
        {/* Status Toast */}
            {submitStatus === 'success' && (
                <div className="alert alert-success shadow-lg mb-6 animate-in fade-in slide-in-from-top-4 duration-300">
                    <span>{submitMessage || '🎉 ¡Juego enviado exitosamente! Tu envío está pendiente de moderación.'}</span>
                </div>
            )}
            {submitStatus === 'error' && (
                <div className="alert alert-error shadow-lg mb-6 animate-in fade-in slide-in-from-top-4 duration-300">
                    <span>❌ {submitMessage || 'Error al enviar el juego. Inténtalo de nuevo.'}</span>
                </div>
            )}
            <h2 className="text-3xl font-bold mb-6 text-base-content">Añadir Nuevo Juego</h2>
            <form onSubmit={handleSubmit} className="space-y-8">
                <FormCard title="Información Básica">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormInput label="Título del Juego" name="title" value={game.title} onInput={handleChange} required />
                        <FormSelect label="Estado Actual" name="status" value={game.status} onInput={handleChange}>
                            {Object.values(GameStatus).map(status => (
                                <option key={status} value={status}>{status}</option>
                            ))}
                        </FormSelect>
                    </div>
                    <FormTextarea label="Descripción Corta" name="description" value={game.description} onInput={handleChange} required />
                    <FormTextarea label="Pitch del Juego" name="pitch" value={game.pitch || ''} onInput={handleChange} />
                </FormCard>

                <FormCard title="Detalles de Desarrollo">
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

                <FormCard title="Enlaces y Multimedia">
                    <FormInput label="URL de la Imagen Principal" name="imageUrl" value={game.imageUrl} onInput={handleChange} required />
                    <FormInput label="URL del Presskit" name="pressKitUrl" value={game.pressKitUrl || ''} onInput={handleChange} />

                    <div>
                        <h4 className="text-lg font-semibold text-base-content mb-2 mt-4">Tiendas</h4>
                        <div className="space-y-2 mb-4">
                            {game.stores.map((store, index) => (
                                <div key={index} className="flex items-center gap-2 bg-base-300 p-3 rounded-lg border border-surface-700">
                                    <span className="flex-1 text-base-content truncate">{store.name}: {store.url}</span>
                                    <button type="button" onClick={() => handleRemoveStore(index)} className="btn btn-error btn-sm btn-ghost btn-square">
                                        <CloseIcon />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-col md:flex-row items-end gap-4 mt-2">
                            <FormInput label="Nombre de Tienda" value={storeName} onInput={(e) => setStoreName(e.currentTarget.value)} />
                            <FormInput label="URL de Tienda" value={storeUrl} onInput={(e) => setStoreUrl(e.currentTarget.value)} />
                            <button type="button" onClick={handleAddStore} className="btn btn-primary">Añadir</button>
                        </div>
                    </div>

                    <div className="mt-6">
                        <h4 className="text-lg font-semibold text-base-content mb-2">Enlaces y Redes</h4>
                        <div className="space-y-2 mb-4">
                            {game.links.map((link, index) => (
                                <div key={index} className="flex items-center gap-2 bg-base-300 p-3 rounded-lg border border-surface-700">
                                    <span className="flex-1 text-base-content truncate">{link.name}: {link.url}</span>
                                    <button type="button" onClick={() => handleRemoveLink(index)} className="btn btn-error btn-sm btn-ghost btn-square">
                                        <CloseIcon/>
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-col md:flex-row items-end gap-4 mt-2">
                            <FormInput label="Nombre del Enlace" value={linkName} onInput={(e) => setLinkName(e.currentTarget.value)} />
                            <FormInput label="URL del Enlace" value={linkUrl} onInput={(e) => setLinkUrl(e.currentTarget.value)} />
                            <button type="button" onClick={handleAddLink} className="btn btn-primary">Añadir</button>
                        </div>
                    </div>
                </FormCard>

                <div className="flex justify-end gap-4 mb-12">
                    <button type="button" onClick={onNavigateToCatalog} className="btn btn-ghost">
                        Cancelar
                    </button>
                    <button type="submit" disabled={isSubmitting} className="btn btn-success">
                        {isSubmitting ? 'Enviando a moderación...' : 'Enviar para Moderación'}
                    </button>
                </div>
            </form>
        </PageLayout>
    );
};

export default AddGamePage;
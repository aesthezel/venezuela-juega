import { useMemo, useState } from 'preact/hooks';
import { route } from 'preact-router';
import { DeveloperPageProps, Game } from '@/types';
import { useDevelopers } from '@/hooks';
import { generateSlug } from '@/utils';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowLeft, faGamepad, faCode, faCubes, faCalendarAlt,
    faUsers, faLayerGroup, faGlobe, faCircleCheck, faPenToSquare, faArrowUpRightFromSquare
} from '@fortawesome/free-solid-svg-icons';
import { GameCard, PageLayout } from '@/components';
import {
    STUDIO_KIND_LABELS,
    StudioProfileEditorModal,
    useDeveloperWorkspace,
    usePublicDeveloperStudio,
} from '@/features/developer';

/**
 * Generates a deterministic HSL color from a string (developer name).
 * Used for the hero gradient background.
 */
const nameToHue = (name: string): number => {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash) % 360;
};

const DeveloperPage = ({ devSlug, games, jamGames, onGameClick }: DeveloperPageProps) => {
    const { getDeveloperBySlug } = useDevelopers(games, jamGames);
    const { studio, linkedGames } = usePublicDeveloperStudio(devSlug);
    const { membershipsByStudioUid = new Map(), updateStudioProfile } = useDeveloperWorkspace({
        includeCatalogRecords: false,
    });
    const [editStudioOpen, setEditStudioOpen] = useState(false);

    const isStudioOwner = Boolean(
        studio && membershipsByStudioUid.get(studio.uid)?.memberRole === 'owner'
    );

    const derivedDeveloper = useMemo(() => {
        if (studio) {
            return (
                getDeveloperBySlug(studio.handle) ??
                getDeveloperBySlug(generateSlug(studio.name))
            );
        }
        if (!devSlug) return undefined;
        return getDeveloperBySlug(devSlug);
    }, [devSlug, getDeveloperBySlug, studio]);

    const developer = useMemo(() => {
        if (!studio) return derivedDeveloper;

        const allCatalogMap = new Map<string, Game>();
        const allJamMap = new Map<string, Game>();
        for (const g of games) {
            if (g.uid) allCatalogMap.set(g.uid, g);
            allCatalogMap.set(g.slug, g);
        }
        for (const g of jamGames) {
            if (g.uid) allJamMap.set(g.uid, g);
            allJamMap.set(g.slug, g);
        }

        const catGames = new Map<string, Game>();
        const jGames = new Map<string, Game>();
        for (const g of derivedDeveloper?.games ?? []) catGames.set(g.uid || g.slug, g);
        for (const g of derivedDeveloper?.jamGames ?? []) jGames.set(g.uid || g.slug, g);

        for (const link of linkedGames) {
            const match =
                (link.sheetKind === 'jams'
                    ? (link.gameUid ? allJamMap.get(link.gameUid) : undefined) ?? allJamMap.get(link.gameSlug)
                    : (link.gameUid ? allCatalogMap.get(link.gameUid) : undefined) ?? allCatalogMap.get(link.gameSlug)) ??
                (link.gameUid ? allCatalogMap.get(link.gameUid) ?? allJamMap.get(link.gameUid) : undefined) ??
                allCatalogMap.get(link.gameSlug) ??
                allJamMap.get(link.gameSlug);
            if (!match) continue;
            const key = match.uid || match.slug;
            if (link.sheetKind === 'jams') {
                jGames.set(key, match);
            } else {
                catGames.set(key, match);
            }
        }

        const finalCatalog = Array.from(catGames.values());
        const finalJams = Array.from(jGames.values());
        const combined = [...finalCatalog, ...finalJams];

        return {
            name: studio.name,
            slug: studio.handle,
            games: finalCatalog,
            jamGames: finalJams,
            allGames: combined,
            coDevs: derivedDeveloper?.coDevs ?? [],
            platforms: [...new Set(combined.flatMap((g) => g.platform))],
            genres: [...new Set(combined.flatMap((g) => g.genre))],
            engines: [...new Set(combined.map((g) => g.engine).filter((e) => e && e !== 'No especificado'))],
            gameCount: combined.length,
            firstRelease: derivedDeveloper?.firstRelease,
            latestRelease: derivedDeveloper?.latestRelease,
        };
    }, [studio, derivedDeveloper, linkedGames, games, jamGames]);

    const hue = useMemo(() => developer ? nameToHue(developer.name) : 220, [developer?.name]);

    const handleGoBack = () => {
        if (window.history.length > 1) {
            window.history.back();
        } else {
            route('/');
        }
    };

    // ── Error states ────────────────────────────────────────────────────

    if (!devSlug) {
        return (
        <PageLayout>
                <div className="text-center py-8">
                    <h1 className="text-[length:var(--vj-text-h2)] font-black text-vj-text mb-4">Desarrollador inválido</h1>
                    <p className="text-vj-text-soft mb-6">No se proporcionó un slug de desarrollador válido.</p>
                    <button
                        type="button"
                        onClick={handleGoBack}
                        className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider transition-colors inline-flex items-center gap-2 mx-auto cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
                        <span>Volver</span>
                    </button>
                </div>
        </PageLayout>
    );
    }

    if (!developer) {
        return (
        <PageLayout>
                <div className="text-center py-8">
                    <h1 className="text-[length:var(--vj-text-h2)] font-black text-vj-text mb-4">Desarrollador no encontrado</h1>
                    <p className="text-vj-text-soft mb-6">El desarrollador que buscas no existe en el catálogo.</p>
                    <button
                        type="button"
                        onClick={handleGoBack}
                        className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider transition-colors inline-flex items-center gap-2 mx-auto cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
                        <span>Volver</span>
                    </button>
                </div>
        </PageLayout>
    );
    }

    // ── Main render ─────────────────────────────────────────────────────

    const hasCatalogGames = developer.games.length > 0;
    const hasJamGames = developer.jamGames.length > 0;

    return (
        <PageLayout backButton={{ onClick: handleGoBack, className: 'mb-10 hover:translate-x-[-4px] transition-transform' }} className="relative z-10">

                {/* ── Hero Header ─────────────────────────────────────────── */}
                <div
                    className="rounded-vj shadow-2xl border border-vj-border/60 mb-12 animate-in zoom-in-95 duration-700 overflow-hidden"
                    style={{
                        background: `linear-gradient(135deg, hsl(${hue}, 50%, 14%) 0%, hsl(${(hue + 40) % 360}, 40%, 10%) 50%, hsl(${(hue + 80) % 360}, 30%, 7%) 100%)`
                    }}
                >
                    <div className="p-6 sm:p-8 lg:p-12">
                        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
                            {/* Name & Badges */}
                            <div className="flex flex-col gap-4">
                                <div className="flex items-center gap-3">
                                    <div
                                        className="w-14 h-14 rounded-vj flex items-center justify-center text-2xl font-black text-vj-text shadow-lg shrink-0 overflow-hidden"
                                        style={{ background: `hsl(${hue}, 60%, 35%)` }}
                                        aria-hidden="true"
                                    >
                                        {studio?.logoUrl ? (
                                            <img
                                                src={studio.logoUrl}
                                                alt={developer.name}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            developer.name.charAt(0).toUpperCase()
                                        )}
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-widest text-vj-muted flex flex-wrap items-center gap-2">
                                            <span>{studio ? STUDIO_KIND_LABELS[studio.studioKind] : 'Desarrollador'}</span>
                                            {studio?.isVerified && (
                                                <span className="inline-flex items-center gap-1 text-vj-lime normal-case tracking-normal">
                                                    <FontAwesomeIcon icon={faCircleCheck} aria-hidden="true" />
                                                    Estudio verificado
                                                </span>
                                            )}
                                        </p>
                                        <h1 className="text-[length:var(--vj-text-display)] font-black text-vj-text tracking-tight leading-[1.08] text-balance">
                                            {developer.name}
                                        </h1>
                                        {studio && (
                                            <p className="text-xs font-mono text-vj-cyan mt-1">
                                                @{studio.handle} · {studio.country || 'Venezuela'} · {studio.uid}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {studio?.bio && (
                                    <p className="text-sm text-vj-text-soft max-w-2xl leading-relaxed">
                                        {studio.bio}
                                    </p>
                                )}

                                {(studio?.websiteUrl || (studio?.socials?.length ?? 0) > 0 || isStudioOwner) && (
                                    <div className="flex flex-wrap items-center gap-2">
                                        {studio?.websiteUrl && (
                                            <a
                                                href={studio.websiteUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="btn btn-sm btn-outline border-vj-border text-vj-text hover:border-vj-cyan rounded-vj-sm text-xs font-bold gap-1.5"
                                            >
                                                <span>Sitio web</span>
                                                <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />
                                            </a>
                                        )}
                                        {studio?.socials.map((soc, idx) => (
                                            <a
                                                key={`${soc.url}-${idx}`}
                                                href={soc.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="btn btn-sm btn-ghost border border-vj-border/70 text-vj-cyan rounded-vj-sm text-xs font-bold"
                                            >
                                                {soc.platform}
                                            </a>
                                        ))}
                                        {isStudioOwner && (
                                            <button
                                                type="button"
                                                onClick={() => setEditStudioOpen(true)}
                                                className="btn btn-sm btn-primary rounded-vj-sm text-xs font-bold gap-1.5"
                                            >
                                                <FontAwesomeIcon icon={faPenToSquare} aria-hidden="true" />
                                                Editar perfil del estudio
                                            </button>
                                        )}
                                    </div>
                                )}

                                {/* Genre badges */}
                                <div className="flex flex-wrap gap-2 mt-2">
                                    {developer.genres.slice(0, 6).map(genre => (
                                        <span key={genre} className="inline-flex items-center rounded-vj-sm border border-vj-border bg-vj-surface-2/90 text-vj-text-soft uppercase text-xs tracking-wider font-bold px-2.5 py-1">
                                            {genre}
                                        </span>
                                    ))}
                                    {developer.genres.length > 6 && (
                                        <span className="inline-flex items-center rounded-vj-sm border border-vj-border bg-vj-surface/90 text-vj-muted text-xs font-bold px-2.5 py-1">
                                            +{developer.genres.length - 6}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Stats row */}
                            <div className="flex flex-wrap gap-4 lg:gap-5">
                                <StatCard icon={faGamepad} value={developer.gameCount.toString()} label="Juegos" hue={hue} />
                                <StatCard icon={faLayerGroup} value={developer.platforms.length.toString()} label="Plataformas" hue={hue} />
                                <StatCard icon={faCubes} value={developer.engines.length.toString()} label="Motores" hue={hue} />
                                {developer.coDevs.length > 0 && (
                                    <StatCard icon={faUsers} value={developer.coDevs.length.toString()} label="Co-devs" hue={hue} />
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Info Cards ──────────────────────────────────────────── */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150">
                    {/* Platforms */}
                    <InfoCard title="Plataformas" icon={faGlobe}>
                        <div className="flex flex-wrap gap-2">
                            {developer.platforms.map(platform => (
                                <span key={platform} className="inline-flex items-center rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft font-bold uppercase tracking-tight text-xs px-2.5 py-1">
                                    {platform}
                                </span>
                            ))}
                        </div>
                    </InfoCard>

                    {/* Engines */}
                    <InfoCard title="Motores" icon={faCode}>
                        <div className="flex flex-wrap gap-2">
                            {developer.engines.length > 0 ? developer.engines.map(engine => (
                                <span key={engine} className="inline-flex items-center rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft font-bold uppercase tracking-tight text-xs px-2.5 py-1">
                                    {engine}
                                </span>
                            )) : (
                                <span className="text-vj-muted text-sm">No especificado</span>
                            )}
                        </div>
                    </InfoCard>

                    {/* Timeline */}
                    <InfoCard title="Trayectoria" icon={faCalendarAlt}>
                        <div className="space-y-2">
                            {developer.firstRelease && (
                                <div className="flex justify-between items-center gap-3">
                                    <span className="text-xs text-vj-muted uppercase font-bold tracking-wider">Primer juego</span>
                                    <span className="text-sm font-bold text-vj-text">{developer.firstRelease}</span>
                                </div>
                            )}
                            {developer.latestRelease && (
                                <div className="flex justify-between items-center gap-3">
                                    <span className="text-xs text-vj-muted uppercase font-bold tracking-wider">Más reciente</span>
                                    <span className="text-sm font-bold text-vj-text">{developer.latestRelease}</span>
                                </div>
                            )}
                            {!developer.firstRelease && !developer.latestRelease && (
                                <span className="text-vj-muted text-sm">Fechas no disponibles</span>
                            )}
                        </div>
                    </InfoCard>
                </div>

                {/* ── Games Grid: Catalog ─────────────────────────────────── */}
                {hasCatalogGames && (
                    <section className="mb-12 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-200">
                        <div className="flex items-center gap-3 mb-6">
                            <FontAwesomeIcon icon={faGamepad} className="text-vj-cyan text-lg" aria-hidden="true" />
                            <h2 className="text-xl font-black text-vj-text uppercase tracking-wider">
                                Catálogo
                            </h2>
                            <span className="inline-flex items-center rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-black px-2 py-0.5">{developer.games.length}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {developer.games.map(game => (
                                <GameCard
                                    key={game.slug}
                                    game={game}
                                    onClick={() => onGameClick(game)}
                                />
                            ))}
                        </div>
                    </section>
                )}

                {/* ── Games Grid: Game jams ───────────────────────────────── */}
                {hasJamGames && (
                    <section className="mb-12 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-300">
                        <div className="flex items-center gap-3 mb-6">
                            <FontAwesomeIcon icon={faCubes} className="text-vj-yellow text-lg" aria-hidden="true" />
                            <h2 className="text-xl font-black text-vj-text uppercase tracking-wider">
                                Game jams
                            </h2>
                            <span className="inline-flex items-center rounded-vj-sm bg-vj-cyan text-vj-ink text-xs font-black px-2 py-0.5">{developer.jamGames.length}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {developer.jamGames.map(game => (
                                <GameCard
                                    key={game.slug}
                                    game={game}
                                    onClick={() => onGameClick(game)}
                                />
                            ))}
                        </div>
                    </section>
                )}

                {/* ── Co-Developers ───────────────────────────────────────── */}
                {developer.coDevs.length > 0 && (
                    <section className="mb-12 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-400">
                        <div className="flex items-center gap-3 mb-4">
                            <FontAwesomeIcon icon={faUsers} className="text-vj-lime text-lg" aria-hidden="true" />
                            <h2 className="text-xl font-black text-vj-text uppercase tracking-wider">
                                Estudios relacionados
                            </h2>
                        </div>
                        <p className="text-vj-text-soft text-sm mb-6">
                            Estos estudios o desarrolladores han colaborado en juegos junto a {developer.name}.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {developer.coDevs.map(coDevName => {
                                const coDevSlug = generateSlug(coDevName);
                                const coDevHue = nameToHue(coDevName);
                                return (
                                    <a
                                        key={coDevName}
                                        href={`/developer/${coDevSlug}`}
                                        className="min-h-[44px] bg-vj-surface rounded-vj shadow-md border border-vj-border/60 hover:border-vj-cyan hover:shadow-xl transition-all duration-300 group p-5 flex items-center gap-4"
                                    >
                                        <div
                                            className="w-10 h-10 rounded-vj-sm flex items-center justify-center text-lg font-black text-vj-text shrink-0 group-hover:scale-110 transition-transform"
                                            style={{ background: `hsl(${coDevHue}, 55%, 35%)` }}
                                            aria-hidden="true"
                                        >
                                            {coDevName.charAt(0).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="font-bold text-vj-text truncate group-hover:text-vj-yellow transition-colors">
                                                {coDevName}
                                            </h3>
                                            <p className="text-xs text-vj-muted uppercase tracking-wider font-bold">
                                                Desarrollador
                                            </p>
                                        </div>
                                    </a>
                                );
                            })}
                        </div>
                    </section>
                )}
                {studio && editStudioOpen && (
                    <StudioProfileEditorModal
                        isOpen={editStudioOpen}
                        studio={studio}
                        onClose={() => setEditStudioOpen(false)}
                        onSave={updateStudioProfile}
                        onHandleChanged={(nextHandle) => route(`/developer/${nextHandle}`)}
                    />
                )}
            </PageLayout>
    );
};

// ── Sub-components ─────────────────────────────────────────────────────────

interface StatCardProps {
    icon: any;
    value: string;
    label: string;
    hue: number;
}

const StatCard = ({ icon, value, label, hue }: StatCardProps) => (
    <div className="flex items-center gap-3 bg-vj-bg-deep/75 rounded-vj px-5 py-3 border border-vj-border/60">
        <div
            className="w-10 h-10 rounded-vj-sm flex items-center justify-center text-vj-text shrink-0"
            style={{ background: `hsl(${hue}, 50%, 30%)` }}
            aria-hidden="true"
        >
            <FontAwesomeIcon icon={icon} />
        </div>
        <div>
            <p className="text-2xl font-black text-vj-text leading-tight">{value}</p>
            <p className="text-xs font-bold uppercase tracking-wider text-vj-muted">{label}</p>
        </div>
    </div>
);

interface InfoCardProps {
    title: string;
    icon: any;
    children: any;
}

const InfoCard = ({ title, icon, children }: InfoCardProps) => (
    <div className="bg-vj-surface shadow-xl border border-vj-border/60 rounded-vj p-6">
        <h2 className="text-sm font-black uppercase tracking-widest text-vj-text mb-4 flex items-center gap-3">
            <FontAwesomeIcon icon={icon} className="text-vj-cyan text-lg" aria-hidden="true" />
            <span>{title}</span>
        </h2>
        <div className="text-vj-text-soft">
            {children}
        </div>
    </div>
);

export default DeveloperPage;

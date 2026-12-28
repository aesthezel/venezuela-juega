import { h } from 'preact';
import { useState } from 'preact/hooks';
import type { JamSettingRow } from '@/types';
import {
    JAM_HERO_GRADIENT_PRESETS,
    isoToLocalDateTimeInput,
    localDateTimeInputToVeIso,
    normalizeEditionInput,
    slugifyJamInput,
    type JamEditorFormState,
} from '../../jamTemplates';
import type { JamEventLifecycleStatus } from '../../types';
import {
    JAM_CARD_CLASS,
    JAM_HINT_CLASS,
    JAM_INPUT_CLASS,
    JAM_LABEL_CLASS,
    JAM_SELECT_CLASS,
    JAM_TEXTAREA_CLASS,
} from './jamFormStyles';

interface JamIdentityFormProps {
    form: JamEditorFormState;
    onChange: (patch: Partial<JamEditorFormState>) => void;
    jamSettings?: JamSettingRow[];
    isEditingExisting: boolean;
    isSlugEditionLocked: boolean;
    canModerate: boolean;
    formPrefix: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const JamIdentityForm = ({
    form,
    onChange,
    jamSettings = [],
    isEditingExisting,
    isSlugEditionLocked,
    canModerate,
    formPrefix,
}: JamIdentityFormProps) => {
    const [slugTouched, setSlugTouched] = useState(isEditingExisting || Boolean(form.slug));

    const handleNameInput = (value: string) => {
        const patch: Partial<JamEditorFormState> = { name: value };
        if (!slugTouched && !isSlugEditionLocked) {
            patch.slug = slugifyJamInput(value);
        }
        onChange(patch);
    };

    const safeAccentPicker = HEX_COLOR_RE.test(form.accentColor) ? form.accentColor : '#FFD02B';
    const safeAccentTextPicker = HEX_COLOR_RE.test(form.accentTextColor)
        ? form.accentTextColor
        : '#111216';

    const showLocationFields = form.attendanceMode === 'offline' || form.attendanceMode === 'hybrid';
    const selectedUidMatchesSetting =
        !form.jamOrgUid || jamSettings.some((s) => s.UID === form.jamOrgUid);

    return (
        <div className="space-y-5">
            {/* Identidad y URL */}
            <section className={JAM_CARD_CLASS}>
                <div>
                    <h2 className="text-base font-semibold text-vj-text">Identidad y URL</h2>
                    <p className={JAM_HINT_CLASS}>
                        Define el nombre público, slug y edición que formarán la ruta{' '}
                        <code className="font-mono text-vj-cyan">
                            /jam/{form.slug || 'mi-sede'}/{form.edition || '2027'}
                        </code>
                        .
                    </p>
                </div>

                {isSlugEditionLocked && (
                    <div
                        role="note"
                        className="rounded-vj-sm border border-vj-yellow/40 bg-vj-yellow/10 px-4 py-3 text-xs text-vj-yellow"
                    >
                        Esta jam ya tiene una versión publicada. Solo un moderador puede modificar el{' '}
                        <strong>slug</strong> o la <strong>edición</strong> para proteger los enlaces indexados.
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5 md:col-span-2">
                        <label htmlFor={`${formPrefix}-name`} className={JAM_LABEL_CLASS}>
                            Nombre completo de la Game Jam *
                        </label>
                        <input
                            id={`${formPrefix}-name`}
                            type="text"
                            value={form.name}
                            onInput={(e) => handleNameInput((e.currentTarget as HTMLInputElement).value)}
                            placeholder="Ej: Global Game Jam Caracas 2027"
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-short-name`} className={JAM_LABEL_CLASS}>
                            Nombre corto (banners y tarjetas)
                        </label>
                        <input
                            id={`${formPrefix}-short-name`}
                            type="text"
                            value={form.shortName}
                            onInput={(e) =>
                                onChange({ shortName: (e.currentTarget as HTMLInputElement).value })
                            }
                            placeholder="Ej: GGJ Caracas"
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-event-status`} className={JAM_LABEL_CLASS}>
                            Estado del evento
                        </label>
                        <select
                            id={`${formPrefix}-event-status`}
                            value={form.eventStatus}
                            onChange={(e) =>
                                onChange({
                                    eventStatus: (e.currentTarget as HTMLSelectElement)
                                        .value as JamEventLifecycleStatus,
                                })
                            }
                            className={JAM_SELECT_CLASS}
                        >
                            <option value="upcoming">Próximamente</option>
                            <option value="open">Inscripciones abiertas</option>
                            <option value="active">En curso</option>
                            <option value="voting">En votación</option>
                            <option value="ended">Finalizada</option>
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-slug`} className={JAM_LABEL_CLASS}>
                            Slug único *
                        </label>
                        <input
                            id={`${formPrefix}-slug`}
                            type="text"
                            disabled={isSlugEditionLocked}
                            value={form.slug}
                            onInput={(e) => {
                                setSlugTouched(true);
                                onChange({
                                    slug: slugifyJamInput((e.currentTarget as HTMLInputElement).value),
                                });
                            }}
                            placeholder="ggj-caracas"
                            className={`${JAM_INPUT_CLASS} font-mono`}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-edition`} className={JAM_LABEL_CLASS}>
                            Edición *
                        </label>
                        <input
                            id={`${formPrefix}-edition`}
                            type="text"
                            disabled={isSlugEditionLocked}
                            value={form.edition}
                            onInput={(e) =>
                                onChange({
                                    edition: normalizeEditionInput(
                                        (e.currentTarget as HTMLInputElement).value
                                    ),
                                })
                            }
                            placeholder="2027"
                            className={`${JAM_INPUT_CLASS} font-mono`}
                        />
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                        <label htmlFor={`${formPrefix}-tagline`} className={JAM_LABEL_CLASS}>
                            Frase resumen (Tagline / SEO)
                        </label>
                        <textarea
                            id={`${formPrefix}-tagline`}
                            rows={2}
                            value={form.tagline}
                            onInput={(e) =>
                                onChange({ tagline: (e.currentTarget as HTMLTextAreaElement).value })
                            }
                            placeholder="Una breve descripción atractiva para tarjetas, portada y Google."
                            className={JAM_TEXTAREA_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-organizer`} className={JAM_LABEL_CLASS}>
                            Organización / Sede organizadora
                        </label>
                        <input
                            id={`${formPrefix}-organizer`}
                            type="text"
                            value={form.organizerName}
                            onInput={(e) =>
                                onChange({
                                    organizerName: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="Ej: Global Game Jam Caracas & Venezuela Juega"
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-platform`} className={JAM_LABEL_CLASS}>
                            Plataforma principal
                        </label>
                        <input
                            id={`${formPrefix}-platform`}
                            type="text"
                            value={form.platform}
                            onInput={(e) =>
                                onChange({ platform: (e.currentTarget as HTMLInputElement).value })
                            }
                            placeholder="globalgamejam.org / itch.io"
                            className={JAM_INPUT_CLASS}
                        />
                    </div>
                </div>
            </section>

            {/* Fechas y enlaces */}
            <section className={JAM_CARD_CLASS}>
                <div>
                    <h2 className="text-base font-semibold text-vj-text">Fechas y enlaces</h2>
                    <p className={JAM_HINT_CLASS}>
                        Las fechas se guardan con zona horaria de Venezuela (UTC-04:00).
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-start-date`} className={JAM_LABEL_CLASS}>
                            Inicio del evento
                        </label>
                        <input
                            id={`${formPrefix}-start-date`}
                            type="datetime-local"
                            value={isoToLocalDateTimeInput(form.startDateIso)}
                            onInput={(e) =>
                                onChange({
                                    startDateIso: localDateTimeInputToVeIso(
                                        (e.currentTarget as HTMLInputElement).value
                                    ),
                                })
                            }
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-end-date`} className={JAM_LABEL_CLASS}>
                            Cierre del evento
                        </label>
                        <input
                            id={`${formPrefix}-end-date`}
                            type="datetime-local"
                            value={isoToLocalDateTimeInput(form.endDateIso)}
                            onInput={(e) =>
                                onChange({
                                    endDateIso: localDateTimeInputToVeIso(
                                        (e.currentTarget as HTMLInputElement).value
                                    ),
                                })
                            }
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-reg-open`} className={JAM_LABEL_CLASS}>
                            Apertura de inscripciones
                        </label>
                        <input
                            id={`${formPrefix}-reg-open`}
                            type="datetime-local"
                            value={isoToLocalDateTimeInput(form.registrationOpenIso)}
                            onInput={(e) =>
                                onChange({
                                    registrationOpenIso: localDateTimeInputToVeIso(
                                        (e.currentTarget as HTMLInputElement).value
                                    ),
                                })
                            }
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-reg-close`} className={JAM_LABEL_CLASS}>
                            Cierre de inscripciones
                        </label>
                        <input
                            id={`${formPrefix}-reg-close`}
                            type="datetime-local"
                            value={isoToLocalDateTimeInput(form.registrationCloseIso)}
                            onInput={(e) =>
                                onChange({
                                    registrationCloseIso: localDateTimeInputToVeIso(
                                        (e.currentTarget as HTMLInputElement).value
                                    ),
                                })
                            }
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-reg-url`} className={JAM_LABEL_CLASS}>
                            URL de inscripción
                        </label>
                        <input
                            id={`${formPrefix}-reg-url`}
                            type="url"
                            value={form.registrationUrl}
                            onInput={(e) =>
                                onChange({
                                    registrationUrl: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="https://..."
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-reg-label`} className={JAM_LABEL_CLASS}>
                            Texto del botón de inscripción
                        </label>
                        <input
                            id={`${formPrefix}-reg-label`}
                            type="text"
                            value={form.registrationLabel}
                            onInput={(e) =>
                                onChange({
                                    registrationLabel: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="Inscríbete"
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-sub-url`} className={JAM_LABEL_CLASS}>
                            URL de entregas / página oficial de la jam
                        </label>
                        <input
                            id={`${formPrefix}-sub-url`}
                            type="url"
                            value={form.submissionUrl}
                            onInput={(e) =>
                                onChange({
                                    submissionUrl: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="https://globalgamejam.org/... o https://itch.io/jam/..."
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-online-url`} className={JAM_LABEL_CLASS}>
                            Espacio virtual (Discord / Stream)
                        </label>
                        <input
                            id={`${formPrefix}-online-url`}
                            type="url"
                            value={form.onlineUrl}
                            onInput={(e) =>
                                onChange({ onlineUrl: (e.currentTarget as HTMLInputElement).value })
                            }
                            placeholder="https://discord.gg/..."
                            className={JAM_INPUT_CLASS}
                        />
                    </div>
                </div>
            </section>

            {/* Modalidad y sede */}
            <section className={JAM_CARD_CLASS}>
                <div>
                    <h2 className="text-base font-semibold text-vj-text">Modalidad y sede</h2>
                    <p className={JAM_HINT_CLASS}>
                        Usado para SEO (`Schema.org Event`) y como respaldo automático del segmento{' '}
                        <em>Sede y ubicación</em>.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-mode`} className={JAM_LABEL_CLASS}>
                            Modalidad del evento
                        </label>
                        <select
                            id={`${formPrefix}-mode`}
                            value={form.attendanceMode}
                            onChange={(e) =>
                                onChange({
                                    attendanceMode: (e.currentTarget as HTMLSelectElement).value as
                                        | 'online'
                                        | 'offline'
                                        | 'hybrid',
                                })
                            }
                            className={JAM_SELECT_CLASS}
                        >
                            <option value="online">Online (remoto)</option>
                            <option value="hybrid">Híbrido (presencial + online)</option>
                            <option value="offline">Presencial</option>
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-country`} className={JAM_LABEL_CLASS}>
                            País (código ISO)
                        </label>
                        <input
                            id={`${formPrefix}-country`}
                            type="text"
                            value={form.locationCountry}
                            onInput={(e) =>
                                onChange({
                                    locationCountry: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="VE"
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    {showLocationFields && (
                        <>
                            <div className="space-y-1.5 md:col-span-2">
                                <label htmlFor={`${formPrefix}-venue`} className={JAM_LABEL_CLASS}>
                                    Nombre del lugar / institución
                                </label>
                                <input
                                    id={`${formPrefix}-venue`}
                                    type="text"
                                    value={form.locationVenue}
                                    onInput={(e) =>
                                        onChange({
                                            locationVenue: (e.currentTarget as HTMLInputElement)
                                                .value,
                                        })
                                    }
                                    placeholder="Ej: Tecninet - C.C. Mediterranean Plaza"
                                    className={JAM_INPUT_CLASS}
                                />
                            </div>
                            <div className="space-y-1.5 md:col-span-2">
                                <label htmlFor={`${formPrefix}-address`} className={JAM_LABEL_CLASS}>
                                    Dirección
                                </label>
                                <input
                                    id={`${formPrefix}-address`}
                                    type="text"
                                    value={form.locationAddress}
                                    onInput={(e) =>
                                        onChange({
                                            locationAddress: (e.currentTarget as HTMLInputElement)
                                                .value,
                                        })
                                    }
                                    placeholder="Av., piso, local, referencia"
                                    className={JAM_INPUT_CLASS}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor={`${formPrefix}-city`} className={JAM_LABEL_CLASS}>
                                    Ciudad
                                </label>
                                <input
                                    id={`${formPrefix}-city`}
                                    type="text"
                                    value={form.locationCity}
                                    onInput={(e) =>
                                        onChange({
                                            locationCity: (e.currentTarget as HTMLInputElement)
                                                .value,
                                        })
                                    }
                                    placeholder="Caracas / Valencia / Maracaibo"
                                    className={JAM_INPUT_CLASS}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor={`${formPrefix}-state`} className={JAM_LABEL_CLASS}>
                                    Estado
                                </label>
                                <input
                                    id={`${formPrefix}-state`}
                                    type="text"
                                    value={form.locationState}
                                    onInput={(e) =>
                                        onChange({
                                            locationState: (e.currentTarget as HTMLInputElement)
                                                .value,
                                        })
                                    }
                                    placeholder="Distrito Capital / Carabobo / Zulia"
                                    className={JAM_INPUT_CLASS}
                                />
                            </div>
                        </>
                    )}
                </div>
            </section>

            {/* Identidad visual */}
            <section className={JAM_CARD_CLASS}>
                <div>
                    <h2 className="text-base font-semibold text-vj-text">Branding y apariencia</h2>
                    <p className={JAM_HINT_CLASS}>
                        Usa URLs HTTPS válidas para imágenes (o rutas relativas que inicien con <code>/</code>).
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label htmlFor={`${formPrefix}-logo-url`} className={JAM_LABEL_CLASS}>
                            URL del logo
                        </label>
                        <input
                            id={`${formPrefix}-logo-url`}
                            type="url"
                            value={form.logoUrl}
                            onInput={(e) =>
                                onChange({ logoUrl: (e.currentTarget as HTMLInputElement).value })
                            }
                            placeholder="https://..."
                            className={JAM_INPUT_CLASS}
                        />
                        {form.logoUrl && (
                            <div className="h-20 rounded-vj-sm border border-vj-border bg-vj-bg-deep p-2 flex items-center justify-center overflow-hidden">
                                <img
                                    src={form.logoUrl}
                                    alt="Vista previa del logo"
                                    className="max-h-full max-w-full object-contain"
                                />
                            </div>
                        )}
                    </div>

                    <div className="space-y-2">
                        <label htmlFor={`${formPrefix}-hero-img`} className={JAM_LABEL_CLASS}>
                            URL de imagen de portada (opcional)
                        </label>
                        <input
                            id={`${formPrefix}-hero-img`}
                            type="url"
                            value={form.heroImage}
                            onInput={(e) =>
                                onChange({ heroImage: (e.currentTarget as HTMLInputElement).value })
                            }
                            placeholder="https://..."
                            className={JAM_INPUT_CLASS}
                        />
                        {form.heroImage && (
                            <div className="h-20 rounded-vj-sm border border-vj-border bg-vj-bg-deep overflow-hidden">
                                <img
                                    src={form.heroImage}
                                    alt="Vista previa de portada"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                        )}
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                        <label htmlFor={`${formPrefix}-hero-grad`} className={JAM_LABEL_CLASS}>
                            Gradiente de portada (cuando no hay imagen)
                        </label>
                        <div className="flex flex-wrap gap-2 pb-1">
                            {JAM_HERO_GRADIENT_PRESETS.map((preset) => (
                                <button
                                    key={preset.value}
                                    type="button"
                                    onClick={() => onChange({ heroGradient: preset.value })}
                                    className={`min-h-[36px] vj-hit-44 px-3 rounded-vj-sm border text-xs font-semibold transition-colors cursor-pointer ${
                                        form.heroGradient === preset.value
                                            ? 'border-vj-yellow bg-vj-yellow/15 text-vj-yellow'
                                            : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text'
                                    }`}
                                >
                                    {preset.label}
                                </button>
                            ))}
                        </div>
                        <input
                            id={`${formPrefix}-hero-grad`}
                            type="text"
                            value={form.heroGradient}
                            onInput={(e) =>
                                onChange({
                                    heroGradient: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="from-[#141519] via-[#2b58ba] to-[#6b3b62]"
                            className={`${JAM_INPUT_CLASS} font-mono text-xs`}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-accent`} className={JAM_LABEL_CLASS}>
                            Color principal (#RRGGBB)
                        </label>
                        <div className="flex items-center gap-2">
                            <input
                                type="color"
                                aria-label="Selector de color principal"
                                value={safeAccentPicker}
                                onInput={(e) =>
                                    onChange({
                                        accentColor: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className="h-[44px] w-14 rounded-vj-sm border border-vj-border bg-vj-bg-deep cursor-pointer shrink-0"
                            />
                            <input
                                id={`${formPrefix}-accent`}
                                type="text"
                                value={form.accentColor}
                                onInput={(e) =>
                                    onChange({
                                        accentColor: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={`${JAM_INPUT_CLASS} font-mono`}
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-accent-text`} className={JAM_LABEL_CLASS}>
                            Color de texto sobre acento (#RRGGBB)
                        </label>
                        <div className="flex items-center gap-2">
                            <input
                                type="color"
                                aria-label="Selector de color de texto sobre acento"
                                value={safeAccentTextPicker}
                                onInput={(e) =>
                                    onChange({
                                        accentTextColor: (e.currentTarget as HTMLInputElement)
                                            .value,
                                    })
                                }
                                className="h-[44px] w-14 rounded-vj-sm border border-vj-border bg-vj-bg-deep cursor-pointer shrink-0"
                            />
                            <input
                                id={`${formPrefix}-accent-text`}
                                type="text"
                                value={form.accentTextColor}
                                onInput={(e) =>
                                    onChange({
                                        accentTextColor: (e.currentTarget as HTMLInputElement)
                                            .value,
                                    })
                                }
                                className={`${JAM_INPUT_CLASS} font-mono`}
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Juegos, benéfico y métricas */}
            <section className={JAM_CARD_CLASS}>
                <div>
                    <h2 className="text-base font-semibold text-vj-text">
                        Juegos históricos, causa benéfica y métricas
                    </h2>
                    <p className={JAM_HINT_CLASS}>
                        Enlaza la sede del catálogo histórico para mostrar automáticamente los videojuegos creados en esta edición.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-uid-select`} className={JAM_LABEL_CLASS}>
                            Sede en catálogo histórico (JamSettings UID)
                        </label>
                        {jamSettings.length > 0 ? (
                            <select
                                id={`${formPrefix}-uid-select`}
                                value={selectedUidMatchesSetting ? form.jamOrgUid : '__custom__'}
                                onChange={(e) => {
                                    const val = (e.currentTarget as HTMLSelectElement).value;
                                    if (val !== '__custom__') {
                                        onChange({ jamOrgUid: val });
                                    }
                                }}
                                className={JAM_SELECT_CLASS}
                            >
                                <option value="">Sin enlazar todavía</option>
                                {jamSettings.map((setting) => (
                                    <option key={setting.UID} value={setting.UID}>
                                        #{setting.UID} — {setting.Venue} ({setting.Venue_City})
                                    </option>
                                ))}
                                {!selectedUidMatchesSetting && (
                                    <option value="__custom__">UID manual: {form.jamOrgUid}</option>
                                )}
                            </select>
                        ) : (
                            <input
                                id={`${formPrefix}-uid-select`}
                                type="text"
                                value={form.jamOrgUid}
                                onInput={(e) =>
                                    onChange({
                                        jamOrgUid: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Ej: 5 (Caracas), 1 (Valencia)..."
                                className={`${JAM_INPUT_CLASS} font-mono`}
                            />
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor={`${formPrefix}-games-title`} className={JAM_LABEL_CLASS}>
                            Título de sección de juegos
                        </label>
                        <input
                            id={`${formPrefix}-games-title`}
                            type="text"
                            value={form.gamesTitle}
                            onInput={(e) =>
                                onChange({
                                    gamesTitle: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="Juegos de esta edición"
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                        <label htmlFor={`${formPrefix}-games-sub`} className={JAM_LABEL_CLASS}>
                            Subtítulo de sección de juegos
                        </label>
                        <input
                            id={`${formPrefix}-games-sub`}
                            type="text"
                            value={form.gamesSubtitle}
                            onInput={(e) =>
                                onChange({
                                    gamesSubtitle: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="Prototipos creados durante la edición"
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="space-y-1.5 md:col-span-2 pt-2 border-t border-vj-hairline">
                        <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[40px]">
                            <input
                                type="checkbox"
                                checked={form.isCharity}
                                onChange={(e) =>
                                    onChange({
                                        isCharity: (e.currentTarget as HTMLInputElement).checked,
                                    })
                                }
                                className="checkbox checkbox-sm checkbox-warning"
                            />
                            <span className="text-sm font-semibold text-vj-text">
                                Evento benéfico / con recaudación de donaciones
                            </span>
                        </label>
                    </div>

                    {form.isCharity && (
                        <>
                            <div className="space-y-1.5">
                                <label htmlFor={`${formPrefix}-don-url`} className={JAM_LABEL_CLASS}>
                                    URL de donación
                                </label>
                                <input
                                    id={`${formPrefix}-don-url`}
                                    type="url"
                                    value={form.donationUrl}
                                    onInput={(e) =>
                                        onChange({
                                            donationUrl: (e.currentTarget as HTMLInputElement)
                                                .value,
                                        })
                                    }
                                    placeholder="https://tiltify.com/..."
                                    className={JAM_INPUT_CLASS}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor={`${formPrefix}-don-goal`} className={JAM_LABEL_CLASS}>
                                    Meta de recaudación (opcional)
                                </label>
                                <input
                                    id={`${formPrefix}-don-goal`}
                                    type="text"
                                    value={form.donationGoal}
                                    onInput={(e) =>
                                        onChange({
                                            donationGoal: (e.currentTarget as HTMLInputElement)
                                                .value,
                                        })
                                    }
                                    placeholder="Ej: $5,000 USD"
                                    className={JAM_INPUT_CLASS}
                                />
                            </div>
                        </>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:col-span-2 pt-2 border-t border-vj-hairline">
                        <div className="space-y-1.5">
                            <label htmlFor={`${formPrefix}-st-part`} className={JAM_LABEL_CLASS}>
                                Participantes (opcional)
                            </label>
                            <input
                                id={`${formPrefix}-st-part`}
                                type="number"
                                min="0"
                                value={form.statsParticipants}
                                onInput={(e) =>
                                    onChange({
                                        statsParticipants: (e.currentTarget as HTMLInputElement)
                                            .value,
                                    })
                                }
                                className={JAM_INPUT_CLASS}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label htmlFor={`${formPrefix}-st-sub`} className={JAM_LABEL_CLASS}>
                                Juegos enviados (opcional)
                            </label>
                            <input
                                id={`${formPrefix}-st-sub`}
                                type="number"
                                min="0"
                                value={form.statsSubmissions}
                                onInput={(e) =>
                                    onChange({
                                        statsSubmissions: (e.currentTarget as HTMLInputElement)
                                            .value,
                                    })
                                }
                                className={JAM_INPUT_CLASS}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label htmlFor={`${formPrefix}-st-ctry`} className={JAM_LABEL_CLASS}>
                                Países (opcional)
                            </label>
                            <input
                                id={`${formPrefix}-st-ctry`}
                                type="number"
                                min="0"
                                value={form.statsCountries}
                                onInput={(e) =>
                                    onChange({
                                        statsCountries: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_CLASS}
                            />
                        </div>
                    </div>

                    {canModerate && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:col-span-2 pt-3 border-t border-vj-hairline">
                            <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[44px]">
                                <input
                                    type="checkbox"
                                    checked={form.isFeatured}
                                    onChange={(e) =>
                                        onChange({
                                            isFeatured: (e.currentTarget as HTMLInputElement)
                                                .checked,
                                        })
                                    }
                                    className="checkbox checkbox-sm checkbox-info"
                                />
                                <span className="text-sm font-semibold text-vj-text">
                                    Destacar en portada / listado (moderación)
                                </span>
                            </label>
                            <div className="space-y-1.5">
                                <label htmlFor={`${formPrefix}-priority`} className={JAM_LABEL_CLASS}>
                                    Prioridad de orden (menor = primero)
                                </label>
                                <input
                                    id={`${formPrefix}-priority`}
                                    type="number"
                                    value={form.sortPriority}
                                    onInput={(e) =>
                                        onChange({
                                            sortPriority:
                                                Number((e.currentTarget as HTMLInputElement).value) ||
                                                0,
                                        })
                                    }
                                    className={JAM_INPUT_CLASS}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
};

export default JamIdentityForm;

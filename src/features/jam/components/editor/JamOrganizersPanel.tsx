import { h } from 'preact';
import { useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCrown, faUserMinus, faUserPlus } from '@fortawesome/free-solid-svg-icons';
import { shortIdentity, type PublicProfileView } from '@/features/blog/types';
import type { JamOrganizerView } from '../../jamTemplates';
import type { JamEvent } from '../../types';
import {
    JAM_CARD_CLASS,
    JAM_HINT_CLASS,
    JAM_INPUT_CLASS,
    JAM_SELECT_CLASS,
} from './jamFormStyles';

interface JamOrganizersPanelProps {
    jam: JamEvent;
    organizers: JamOrganizerView[];
    profilesById: Record<string, PublicProfileView>;
    canManage: boolean;
    onAddOrganizer: (userIdHex: string, role: 'co_organizer' | 'editor') => Promise<void>;
    onRemoveOrganizer: (userIdHex: string) => Promise<void>;
}

const JamOrganizersPanel = ({
    jam,
    organizers,
    profilesById,
    canManage,
    onAddOrganizer,
    onRemoveOrganizer,
}: JamOrganizersPanelProps) => {
    const [newHex, setNewHex] = useState('');
    const [newRole, setNewRole] = useState<'co_organizer' | 'editor'>('co_organizer');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

    const ownerProfile = jam.ownerId ? profilesById[jam.ownerId.toLowerCase()] : undefined;
    const ownerName = ownerProfile?.displayName || (jam.ownerId ? shortIdentity(jam.ownerId) : 'Sin asignar');

    const handleAdd = async () => {
        if (!newHex.trim() || busy) return;
        setBusy(true);
        setMessage(null);
        try {
            await onAddOrganizer(newHex.trim(), newRole);
            setNewHex('');
            setMessage({ kind: 'ok', text: 'Colaborador asignado a esta Game Jam.' });
        } catch (err) {
            setMessage({
                kind: 'error',
                text: err instanceof Error ? err.message : String(err),
            });
        } finally {
            setBusy(false);
        }
    };

    const handleRemove = async (userId: string) => {
        if (busy) return;
        setBusy(true);
        setMessage(null);
        try {
            await onRemoveOrganizer(userId);
            setMessage({ kind: 'ok', text: 'Colaborador removido.' });
        } catch (err) {
            setMessage({
                kind: 'error',
                text: err instanceof Error ? err.message : String(err),
            });
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className={JAM_CARD_CLASS}>
            <div>
                <h2 className="text-base font-semibold text-vj-text">Equipo de organizadores</h2>
                <p className={JAM_HINT_CLASS}>
                    Los co-organizadores y editores pueden editar esta página y enviar cambios a moderación junto contigo.
                </p>
            </div>

            <div className="rounded-vj-sm border border-vj-yellow/35 bg-vj-yellow/10 px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <FontAwesomeIcon icon={faCrown} className="text-vj-yellow text-xs shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                        <div className="text-sm font-semibold text-vj-text truncate">{ownerName}</div>
                        {jam.ownerId && (
                            <div className="text-xs font-mono text-vj-muted truncate">
                                {shortIdentity(jam.ownerId)}
                            </div>
                        )}
                    </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-vj-sm border border-vj-yellow/45 bg-vj-bg-deep text-xs font-semibold text-vj-yellow shrink-0">
                    Propietario
                </span>
            </div>

            {canManage && (
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-2.5">
                    <div>
                        <label htmlFor="jam-org-hex" className="sr-only">
                            Identity hex del co-organizador
                        </label>
                        <input
                            id="jam-org-hex"
                            type="text"
                            value={newHex}
                            onInput={(e) => setNewHex((e.currentTarget as HTMLInputElement).value)}
                            placeholder="Identity hex de 64 caracteres..."
                            className={`${JAM_INPUT_CLASS} font-mono text-xs`}
                        />
                    </div>
                    <div>
                        <label htmlFor="jam-org-role" className="sr-only">
                            Rol
                        </label>
                        <select
                            id="jam-org-role"
                            value={newRole}
                            onChange={(e) =>
                                setNewRole(
                                    (e.currentTarget as HTMLSelectElement).value as
                                        | 'co_organizer'
                                        | 'editor'
                                )
                            }
                            className={JAM_SELECT_CLASS}
                        >
                            <option value="co_organizer">Co-organizador</option>
                            <option value="editor">Editor</option>
                        </select>
                    </div>
                    <button
                        type="button"
                        disabled={busy || !newHex.trim()}
                        onClick={handleAdd}
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-semibold hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faUserPlus} className="text-xs" aria-hidden="true" />
                        <span>Asignar</span>
                    </button>
                </div>
            )}

            {message && (
                <p
                    role={message.kind === 'error' ? 'alert' : 'status'}
                    className={`text-xs font-semibold ${
                        message.kind === 'error' ? 'text-vj-red' : 'text-vj-lime'
                    }`}
                >
                    {message.text}
                </p>
            )}

            {organizers.length === 0 ? (
                <p className="text-xs text-vj-muted py-2">
                    Aún no hay co-organizadores ni editores adicionales asignados.
                </p>
            ) : (
                <ul className="space-y-2">
                    {organizers.map((org) => {
                        const prof = profilesById[org.userId.toLowerCase()];
                        const displayName = prof?.displayName || shortIdentity(org.userId);
                        return (
                            <li
                                key={org.id || org.userId}
                                className="flex items-center justify-between gap-2 rounded-vj-sm border border-vj-border bg-vj-bg-deep px-3.5 py-2.5"
                            >
                                <div className="min-w-0">
                                    <div className="text-sm font-semibold text-vj-text truncate">
                                        {displayName}
                                    </div>
                                    <div className="text-xs font-mono text-vj-muted truncate">
                                        {shortIdentity(org.userId)}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="px-2 py-0.5 rounded-vj-sm border border-vj-border bg-vj-surface text-xs font-semibold text-vj-cyan">
                                        {org.role === 'editor' ? 'Editor' : 'Co-organizador'}
                                    </span>
                                    {canManage && (
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() => handleRemove(org.userId)}
                                            aria-label={`Remover a ${displayName}`}
                                            className="min-h-[36px] min-w-[36px] vj-hit-44 rounded-vj-sm border border-vj-red/45 bg-vj-red/15 text-vj-red hover:bg-vj-red/25 inline-flex items-center justify-center cursor-pointer disabled:opacity-45"
                                        >
                                            <FontAwesomeIcon icon={faUserMinus} className="text-xs" aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
};

export default JamOrganizersPanel;

import { useEffect, useRef, useState } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { PageLayout } from '@/components';
import { useSpacetimeDB } from '@/spacetimedb/connection';

const AuthCallbackPage = (_props: RoutableProps) => {
    const { completeAuthCallback } = useSpacetimeDB();
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const startedRef = useRef(false);

    useEffect(() => {
        if (startedRef.current) return;
        startedRef.current = true;

        completeAuthCallback()
            .then((returnTo) => {
                route(returnTo || '/', true);
            })
            .catch((err) => {
                setErrorMessage(
                    err instanceof Error
                        ? err.message
                        : 'No se pudo completar el inicio de sesión con SpacetimeAuth.'
                );
            });
    }, [completeAuthCallback]);

    return (
        <PageLayout>
            <div className="max-w-md mx-auto py-24 px-6 text-center">
                {errorMessage ? (
                    <div className="bg-base-200 border border-surface-700 rounded-3xl p-8 shadow-2xl space-y-4">
                        <h1 className="text-xl font-semibold text-white">Error al iniciar sesión</h1>
                        <p className="text-sm text-base-content/70 leading-relaxed">{errorMessage}</p>
                        <button
                            type="button"
                            onClick={() => route('/', true)}
                            className="btn btn-primary rounded-2xl w-full font-bold"
                        >
                            Volver al inicio
                        </button>
                    </div>
                ) : (
                    <div className="bg-base-200 border border-surface-700 rounded-3xl p-8 shadow-2xl space-y-4">
                        <span className="loading loading-spinner loading-lg text-accent-teal" />
                        <h1 className="text-lg font-semibold text-white">Conectando tu cuenta…</h1>
                        <p className="text-xs text-base-content/70">
                            Verificando sesión con SpacetimeAuth y sincronizando tu progreso.
                        </p>
                    </div>
                )}
            </div>
        </PageLayout>
    );
};

export default AuthCallbackPage;

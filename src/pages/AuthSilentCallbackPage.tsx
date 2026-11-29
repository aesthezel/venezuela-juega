import { useEffect } from 'preact/hooks';
import type { RoutableProps } from 'preact-router';
import { getUserManager } from '@/spacetimedb/auth';

const AuthSilentCallbackPage = (_props: RoutableProps) => {
    useEffect(() => {
        getUserManager()?.signinSilentCallback().catch((error) => {
            console.warn('[SpacetimeAuth] Silent callback failed:', error);
        });
    }, []);

    return null;
};

export default AuthSilentCallbackPage;
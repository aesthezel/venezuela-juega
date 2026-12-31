import { createContext } from 'preact';
import { useContext, useState, useEffect, useCallback, useRef } from 'preact/hooks';
import { ComponentChildren } from 'preact';
import type { SubscriptionHandle } from '@/spacetimedb/module_bindings';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { SITE_FEATURE_FLAGS, useSiteConfig } from '@/spacetimedb/useSiteConfig';

const FireflyOverlayContext = createContext<any[]>([]);
const FireflyPresenceContext = createContext<Record<string, number>>({});

interface FireflyProviderProps {
  currentPath: string;
  children: ComponentChildren;
}

const normalizePath = (p: string) => p.replace(/\/$/, '') || '/';
const FIREFLY_MIN_MOVE_DELTA = 0.25;
const FIREFLY_KEEPALIVE_MS = 20_000;

/**
 * Consulta indexada por `location` para evitar escaneos secuenciales sobre `firefly`
 * y broadcast N² de cursores entre páginas distintas.
 */
export function buildFireflySubscriptionQueries(
  tables: Pick<typeof import('@/spacetimedb/module_bindings').tables, 'firefly'>,
  location: string
) {
  const normalized = normalizePath(location);
  return [tables.firefly.where((row) => row.location.eq(normalized))];
}

/**
 * Single provider that:
 * 1. Gates both subscription and heartbeat on `feature_fireflies_enabled`
 * 2. Subscribes lazily and scoped by `location` index (`location_idx`)
 * 3. Throttles heartbeats so idle cursors never spam `updateFirefly`
 */
export const FireflyProvider = ({ currentPath, children }: FireflyProviderProps) => {
  const { connection, identity, isConnected } = useSpacetimeDB();
  const { isFeatureEnabled, isSiteConfigLoaded } = useSiteConfig();
  const firefliesEnabled =
    isSiteConfigLoaded && isFeatureEnabled(SITE_FEATURE_FLAGS.FIREFLIES, true);

  const [otherFireflies, setOtherFireflies] = useState<any[]>([]);
  const [presenceBySlug, setPresenceBySlug] = useState<Record<string, number>>({});
  const mousePos = useRef({ x: 50, y: 50 });
  const pendingPointerRef = useRef<{ pageX: number; pageY: number } | null>(null);
  const lastSentRef = useRef<{ x: number; y: number; location: string; atMs: number } | null>(null);
  const moveRafRef = useRef<number | null>(null);
  const currentPathRef = useRef(currentPath);
  const computeRef = useRef<(() => void) | null>(null);

  currentPathRef.current = currentPath;

  // --- Mouse/Touch tracking (only when feature is enabled) ---

  const schedulePointerMeasure = useCallback((pageX: number, pageY: number) => {
    pendingPointerRef.current = { pageX, pageY };
    if (moveRafRef.current !== null) return;
    moveRafRef.current = requestAnimationFrame(() => {
      moveRafRef.current = null;
      const point = pendingPointerRef.current;
      pendingPointerRef.current = null;
      if (!point) return;
      const scrollWidth = document.documentElement.scrollWidth || document.body.scrollWidth;
      const scrollHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
      if (scrollWidth <= 0 || scrollHeight <= 0) return;
      const x = (point.pageX / scrollWidth) * 100;
      const y = (point.pageY / scrollHeight) * 100;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      mousePos.current = { x, y };
    });
  }, []);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      schedulePointerMeasure(e.pageX, e.pageY);
    },
    [schedulePointerMeasure]
  );

  const handleTouchStart = useCallback(
    (e: TouchEvent) => {
      if (e.touches && e.touches.length > 0) {
        schedulePointerMeasure(e.touches[0].pageX, e.touches[0].pageY);
      }
    },
    [schedulePointerMeasure]
  );

  useEffect(() => {
    if (!firefliesEnabled) return;
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });

    return () => {
      if (moveRafRef.current !== null) {
        cancelAnimationFrame(moveRafRef.current);
        moveRafRef.current = null;
      }
      pendingPointerRef.current = null;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchstart', handleTouchStart);
    };
  }, [firefliesEnabled, handleMouseMove, handleTouchStart]);

  // --- Heartbeat (only when enabled; skips redundant updates while idle) ---

  const sendUpdate = useCallback(() => {
    if (!firefliesEnabled || !isConnected || !connection) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const { x, y } = mousePos.current;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const normalizedLocation = normalizePath(currentPathRef.current);
    const nowMs = Date.now();
    const last = lastSentRef.current;
    if (
      last &&
      last.location === normalizedLocation &&
      Math.abs(last.x - x) < FIREFLY_MIN_MOVE_DELTA &&
      Math.abs(last.y - y) < FIREFLY_MIN_MOVE_DELTA &&
      nowMs - last.atMs < FIREFLY_KEEPALIVE_MS
    ) {
      return;
    }
    lastSentRef.current = { x, y, location: normalizedLocation, atMs: nowMs };
    connection.reducers.updateFirefly({
      x,
      y,
      location: normalizedLocation,
    });
  }, [firefliesEnabled, isConnected, connection]);

  useEffect(() => {
    if (!firefliesEnabled || !isConnected || !connection) {
      lastSentRef.current = null;
      return;
    }
    sendUpdate();
    const interval = setInterval(sendUpdate, 2000);
    return () => clearInterval(interval);
  }, [firefliesEnabled, isConnected, connection, sendUpdate]);

  // --- Scoped, lazy subscription & listeners (active only when feature is enabled) ---

  const normalizedPath = normalizePath(currentPath);

  useEffect(() => {
    if (!firefliesEnabled || !isConnected || !connection || !identity) {
      setOtherFireflies((prev) => (prev.length === 0 ? prev : []));
      setPresenceBySlug((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      return;
    }

    let disposed = false;
    let rafId: number | null = null;
    let subHandle: SubscriptionHandle | null = null;

    const computeFireflyData = () => {
      if (disposed || !connection || !connection.db || !connection.db.firefly) return;

      const nearby: any[] = [];
      const slugCounts: Record<string, number> = {};

      for (const f of connection.db.firefly.iter()) {
        const loc = normalizePath(f.location);

        if (loc === normalizedPath && f.playerId.toHexString() !== identity) {
          nearby.push(f);
        }

        const match = loc.match(/^\/games?\/(.+)$/);
        if (match) {
          const slug = match[1];
          slugCounts[slug] = (slugCounts[slug] || 0) + 1;
        }
      }

      setOtherFireflies((prev) => {
        if (prev.length !== nearby.length) return nearby;
        if (prev.length === 0) return prev;
        const isSame = prev.every((item, idx) => {
          const next = nearby[idx];
          return (
            item.playerId.toHexString() === next.playerId.toHexString() &&
            item.x === next.x &&
            item.y === next.y
          );
        });
        return isSame ? prev : nearby;
      });

      setPresenceBySlug((prev) => {
        const prevKeys = Object.keys(prev);
        const newKeys = Object.keys(slugCounts);
        if (prevKeys.length === newKeys.length && prevKeys.every((k) => prev[k] === slugCounts[k])) {
          return prev;
        }
        return slugCounts;
      });
    };

    const scheduleCompute = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        computeFireflyData();
      });
    };

    computeRef.current = scheduleCompute;
    connection.db.firefly.onInsert(scheduleCompute);
    connection.db.firefly.onUpdate(scheduleCompute);
    connection.db.firefly.onDelete(scheduleCompute);

    void import('@/spacetimedb/module_bindings')
      .then(({ tables }) => {
        if (disposed) return;
        try {
          subHandle = connection
            .subscriptionBuilder()
            .onApplied(() => {
              if (!disposed) computeFireflyData();
            })
            .onError(() => {
              /* ignore transient subscription errors */
            })
            .subscribe(buildFireflySubscriptionQueries(tables, normalizedPath));
        } catch {
          /* ignore if connection closed before subscribing */
        }
      })
      .catch(() => {
        /* ignore lazy chunk load failure */
      });

    return () => {
      disposed = true;
      computeRef.current = null;
      if (rafId !== null) cancelAnimationFrame(rafId);
      connection.db.firefly.removeOnInsert(scheduleCompute);
      connection.db.firefly.removeOnUpdate(scheduleCompute);
      connection.db.firefly.removeOnDelete(scheduleCompute);
      if (subHandle && !subHandle.isEnded()) {
        try {
          subHandle.unsubscribe();
        } catch {
          /* ignore if socket already closed */
        }
      }
    };
  }, [firefliesEnabled, isConnected, connection, identity, normalizedPath]);

  // On route change: notify server ONCE (deferred to next frame) and recompute overlay
  useEffect(() => {
    if (!firefliesEnabled || !isConnected || !connection) return;
    const raf = requestAnimationFrame(() => {
      sendUpdate();
      computeRef.current?.();
    });
    return () => cancelAnimationFrame(raf);
  }, [firefliesEnabled, normalizedPath, isConnected, connection, sendUpdate]);

  return (
    <FireflyPresenceContext.Provider value={presenceBySlug}>
      <FireflyOverlayContext.Provider value={otherFireflies}>
        {children}
      </FireflyOverlayContext.Provider>
    </FireflyPresenceContext.Provider>
  );
};

export const useFireflyOverlay = () => {
  const otherFireflies = useContext(FireflyOverlayContext);
  return { otherFireflies };
};

export const useFireflyPresence = (slug: string): number => {
  const presenceBySlug = useContext(FireflyPresenceContext);
  return presenceBySlug[slug] || 0;
};

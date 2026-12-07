import { createContext } from 'preact';
import { useContext, useState, useEffect, useCallback, useRef } from 'preact/hooks';
import { ComponentChildren } from 'preact';
import { useSpacetimeDB } from '@/spacetimedb/connection';

const FireflyOverlayContext = createContext<any[]>([]);
const FireflyPresenceContext = createContext<Record<string, number>>({});

interface FireflyProviderProps {
  currentPath: string;
  children: ComponentChildren;
}

const normalizePath = (p: string) => p.replace(/\/$/, '') || '/';

/**
 * Single provider that:
 * 1. Tracks mouse/touch position and sends heartbeat
 * 2. Iterates firefly table ONCE per update
 * 3. Splits Overlay (mouse moves) from Presence (slug counts)
 *    so mouse events NEVER trigger re-renders in GameCard/GameList.
 *
 * Uses `currentPathRef` so route changes NEVER tear down the heartbeat interval
 * or SpacetimeDB listeners, and never send duplicate `updateFirefly` calls.
 */
export const FireflyProvider = ({ currentPath, children }: FireflyProviderProps) => {
  const { connection, identity, isConnected } = useSpacetimeDB();
  const [otherFireflies, setOtherFireflies] = useState<any[]>([]);
  const [presenceBySlug, setPresenceBySlug] = useState<Record<string, number>>({});
  const mousePos = useRef({ x: 50, y: 50 });
  const moveRafRef = useRef<number | null>(null);
  const currentPathRef = useRef(currentPath);
  const computeRef = useRef<(() => void) | null>(null);

  currentPathRef.current = currentPath;

  // --- Mouse/Touch tracking ---

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (moveRafRef.current !== null) return;
    moveRafRef.current = requestAnimationFrame(() => {
      moveRafRef.current = null;
      const scrollWidth = document.documentElement.scrollWidth || document.body.scrollWidth;
      const scrollHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
      if (scrollWidth <= 0 || scrollHeight <= 0) return;
      const x = (e.pageX / scrollWidth) * 100;
      const y = (e.pageY / scrollHeight) * 100;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      mousePos.current = { x, y };
    });
  }, []);

  const handleTouch = useCallback((e: TouchEvent) => {
    if (e.touches && e.touches.length > 0) {
      const scrollWidth = document.documentElement.scrollWidth || document.body.scrollWidth;
      const scrollHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
      if (scrollWidth <= 0 || scrollHeight <= 0) return;
      const x = (e.touches[0].pageX / scrollWidth) * 100;
      const y = (e.touches[0].pageY / scrollHeight) * 100;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      mousePos.current = { x, y };
    }
  }, []);

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchstart', handleTouch, { passive: true });
    window.addEventListener('touchmove', handleTouch, { passive: true });

    return () => {
      if (moveRafRef.current !== null) {
        cancelAnimationFrame(moveRafRef.current);
        moveRafRef.current = null;
      }
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchstart', handleTouch);
      window.removeEventListener('touchmove', handleTouch);
    };
  }, [handleMouseMove, handleTouch]);

  // --- Heartbeat (stable reference; never resets interval on navigation) ---

  const sendUpdate = useCallback(() => {
    if (!isConnected || !connection) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const { x, y } = mousePos.current;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    connection.reducers.updateFirefly({
      x,
      y,
      location: currentPathRef.current,
    });
  }, [isConnected, connection]);

  useEffect(() => {
    if (!isConnected || !connection) return;
    sendUpdate();
    const interval = setInterval(sendUpdate, 2000);
    return () => clearInterval(interval);
  }, [isConnected, connection, sendUpdate]);

  // --- Listeners registered ONCE per connection (not per route change) ---

  useEffect(() => {
    if (!isConnected || !connection || !identity) return;

    let rafId: number | null = null;

    const computeFireflyData = () => {
      if (!connection || !connection.db || !connection.db.firefly) return;

      const normalizedPath = normalizePath(currentPathRef.current);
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
        if (prev.length === 0 && nearby.length === 0) return prev;
        return nearby;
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
    computeFireflyData();

    connection.db.firefly.onInsert(scheduleCompute);
    connection.db.firefly.onUpdate(scheduleCompute);
    connection.db.firefly.onDelete(scheduleCompute);

    return () => {
      computeRef.current = null;
      if (rafId !== null) cancelAnimationFrame(rafId);
      connection.db.firefly.removeOnInsert(scheduleCompute);
      connection.db.firefly.removeOnUpdate(scheduleCompute);
      connection.db.firefly.removeOnDelete(scheduleCompute);
    };
  }, [isConnected, connection, identity]);

  // On route change: notify server ONCE (deferred to next frame) and recompute overlay
  useEffect(() => {
    if (!isConnected || !connection) return;
    const raf = requestAnimationFrame(() => {
      sendUpdate();
      computeRef.current?.();
    });
    return () => cancelAnimationFrame(raf);
  }, [currentPath, isConnected, connection, sendUpdate]);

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

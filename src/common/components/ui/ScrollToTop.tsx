import { memo } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronUp } from '@fortawesome/free-solid-svg-icons';

const SCROLL_SHOW_THRESHOLD = 300;

const ScrollToTop = () => {
    const [visible, setVisible] = useState(false);
    const visibleRef = useRef(false);

    useEffect(() => {
        let rafId: number | null = null;

        const update = () => {
            rafId = null;
            const y = window.scrollY || window.pageYOffset || document.documentElement.scrollTop;
            const isVisibleNow = y > SCROLL_SHOW_THRESHOLD;

            if (visibleRef.current !== isVisibleNow) {
                visibleRef.current = isVisibleNow;
                setVisible(isVisibleNow);
            }
        };

        const handleScroll = () => {
            if (rafId === null) {
                rafId = window.requestAnimationFrame(update);
            }
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        update();

        return () => {
            window.removeEventListener('scroll', handleScroll);
            if (rafId !== null) window.cancelAnimationFrame(rafId);
        };
    }, []);

    const sharedStyle = {
        opacity: visible ? 1 : 0,
        transform: `translateY(${visible ? 0 : 12}px)`,
        pointerEvents: visible ? 'auto' : 'none',
        transition: 'opacity 180ms var(--vj-ease), transform 180ms var(--vj-ease)',
    } as const;

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <>
            {/* ── Desktop Version ── */}
            <button
                type="button"
                onClick={scrollToTop}
                aria-label="Ir arriba"
                className="hidden md:flex fixed right-8 bottom-8 z-[70] w-11 h-11 rounded-vj-sm bg-vj-surface hover:bg-vj-surface-2 border border-vj-border hover:border-vj-text/20 items-center justify-center transition-colors cursor-pointer active:scale-[0.98]"
                style={sharedStyle}
            >
                <FontAwesomeIcon
                    icon={faChevronUp}
                    className="text-vj-text-soft text-sm"
                    aria-hidden="true"
                />
            </button>

            {/* ── Mobile Version ── */}
            <div
                className="md:hidden fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-4 right-4 z-[10]"
                style={sharedStyle}
            >
                <button
                    type="button"
                    onClick={scrollToTop}
                    className="flex items-center justify-center gap-2 w-full h-11 px-4 bg-vj-surface hover:bg-vj-surface-2 border border-vj-border rounded-vj-sm active:scale-[0.98] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                    <FontAwesomeIcon icon={faChevronUp} className="text-xs text-vj-muted" aria-hidden="true" />
                    <span className="text-sm font-medium text-vj-text">
                        Ir hacia arriba
                    </span>
                </button>
            </div>
        </>
    );
};

export default memo(ScrollToTop);

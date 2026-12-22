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
        transform: `translateY(${visible ? 0 : 20}px) scale(${visible ? 1 : 0.95})`,
        pointerEvents: visible ? 'auto' : 'none',
        transition: 'opacity 300ms ease, transform 300ms ease',
    } as const;

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <>
            {/* ── Desktop Version (Circular) ── */}
            <button
                type="button"
                onClick={scrollToTop}
                aria-label="Ir arriba"
                className="hidden md:flex fixed right-8 bottom-8 z-[70] w-14 h-14 rounded-full bg-base-300/80 backdrop-blur-md border border-surface-700 shadow-2xl items-center justify-center group hover:border-accent-teal-dark/50 hover:bg-base-300/90 cursor-pointer"
                style={sharedStyle}
            >
                <FontAwesomeIcon
                    icon={faChevronUp}
                    className="text-base-content text-lg group-hover:text-accent-teal group-hover:-translate-y-1 transition-all duration-300"
                />
            </button>

            {/* ── Mobile Version (Horizontal Bar) ── */}
            <div
                className="md:hidden fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-4 right-4 z-[10]"
                style={sharedStyle}
            >
                <button
                    type="button"
                    onClick={scrollToTop}
                    className="flex items-center justify-between w-full px-6 py-4 bg-base-200/95 backdrop-blur-2xl border border-surface-700 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.4)] active:scale-[0.98] transition-transform duration-200 group"
                >
                    <div className="flex items-center gap-4">
                        <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-accent-teal-dark/20 text-accent-teal group-hover:bg-accent-teal-dark/30 transition-colors">
                            <FontAwesomeIcon icon={faChevronUp} className="text-sm" />
                        </div>
                        <span className="text-xs font-black uppercase tracking-[0.2em] text-base-content/90">
                            Ir hacia arriba
                        </span>
                    </div>

                    {/* Decorative line/indicator */}
                    <div className="flex items-center gap-2">
                        <div className="h-1 w-12 rounded-full bg-base-300 overflow-hidden">
                            <div className="h-full w-full bg-gradient-to-r from-accent-teal-dark to-accent-teal animate-pulse" />
                        </div>
                    </div>
                </button>
            </div>
        </>
    );
};

export default memo(ScrollToTop);

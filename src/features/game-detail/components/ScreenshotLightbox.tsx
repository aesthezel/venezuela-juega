import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTimes, faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { useSwipeGesture } from '@/common/hooks/useSwipeGesture';

interface ScreenshotLightboxProps {
    isOpen: boolean;
    onClose: () => void;
    screenshots: string[];
    initialIndex?: number;
}

/**
 * ScreenshotLightbox component
 * A reusable, premium lightbox for viewing screenshots in full size.
 * Uses Preact Portals to render outside the main component tree for perfect positioning.
 */
const ScreenshotLightbox = ({ isOpen, onClose, screenshots, initialIndex = 0 }: ScreenshotLightboxProps) => {
    const [currentIndex, setCurrentIndex] = useState(initialIndex);
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const modalBoxRef = useRef<HTMLDivElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);

    // Sync currentIndex when initialIndex changes or lightbox opens
    useEffect(() => {
        if (isOpen) {
            setCurrentIndex(initialIndex);
        }
    }, [initialIndex, isOpen]);

    const showPrev = useCallback(() => {
        if (screenshots.length <= 1) return;
        setCurrentIndex(prev => (prev - 1 + screenshots.length) % screenshots.length);
    }, [screenshots.length]);

    const showNext = useCallback(() => {
        if (screenshots.length <= 1) return;
        setCurrentIndex(prev => (prev + 1) % screenshots.length);
    }, [screenshots.length]);

    const { swipeHandlers, dragOffset, isDragging } = useSwipeGesture({
        onSwipeLeft: showNext,
        onSwipeRight: showPrev,
        disabled: !isOpen || screenshots.length <= 1,
        threshold: 40,
        maxDragOffset: 200,
    });

    useEffect(() => {
        if (!isOpen) return;

        previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const focusTimer = setTimeout(() => {
            closeButtonRef.current?.focus();
        }, 0);

        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopImmediatePropagation();
                onClose();
                return;
            }
            if (e.key === 'ArrowLeft') showPrev();
            if (e.key === 'ArrowRight') showNext();
            if (e.key === 'Tab' && modalBoxRef.current) {
                const focusables = Array.from(
                    modalBoxRef.current.querySelectorAll<HTMLElement>('button:not([disabled])')
                );
                if (focusables.length === 0) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };
        window.addEventListener('keydown', onKey);

        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            clearTimeout(focusTimer);
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = originalOverflow;
            previousFocusRef.current?.focus?.();
        };
    }, [isOpen, screenshots.length, onClose]);

    if (!isOpen || !screenshots || screenshots.length === 0) return null;

    const lightboxContent = (
        <div
            className="modal modal-open z-[9999] bg-vj-bg-deep/95 backdrop-blur-xl animate-in fade-in duration-300"
            role="dialog"
            aria-modal="true"
            aria-label="Visor de capturas"
            onClick={onClose}
        >
            <div 
                ref={modalBoxRef}
                className="modal-box max-w-5xl w-[90vw] h-[85vh] bg-transparent shadow-none p-0 flex items-center justify-center overflow-visible touch-pan-y select-none"
                onClick={(e) => e.stopPropagation()}
                {...swipeHandlers}
            >
                {/* Close Button */}
                <button
                    ref={closeButtonRef}
                    type="button"
                    onClick={onClose}
                    className="w-11 h-11 rounded-full absolute -top-4 sm:-top-12 -right-4 sm:-right-12 text-vj-text hover:text-vj-yellow bg-vj-bg-deep/90 hover:bg-vj-surface-2 z-[10001] shadow-xl border border-vj-border hover:border-vj-yellow flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Cerrar"
                >
                    <FontAwesomeIcon icon={faTimes} className="text-xl" aria-hidden="true" />
                </button>

                {/* Navigation Arrows */}
                {screenshots.length > 1 && (
                    <>
                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); showPrev(); }}
                            className="w-11 h-11 rounded-full absolute left-0 sm:-left-16 top-1/2 -translate-y-1/2 text-vj-text hover:text-vj-yellow bg-vj-bg-deep/90 hover:bg-vj-surface-2 z-[10001] shadow-xl border border-vj-border hover:border-vj-yellow flex items-center justify-center transition-colors cursor-pointer"
                            aria-label="Anterior"
                        >
                            <FontAwesomeIcon icon={faChevronLeft} className="text-xl" aria-hidden="true" />
                        </button>

                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); showNext(); }}
                            className="w-11 h-11 rounded-full absolute right-0 sm:-right-16 top-1/2 -translate-y-1/2 text-vj-text hover:text-vj-yellow bg-vj-bg-deep/90 hover:bg-vj-surface-2 z-[10001] shadow-xl border border-vj-border hover:border-vj-yellow flex items-center justify-center transition-colors cursor-pointer"
                            aria-label="Siguiente"
                        >
                            <FontAwesomeIcon icon={faChevronRight} className="text-xl" aria-hidden="true" />
                        </button>
                    </>
                )}

                {/* Image Container */}
                <div
                    className={`w-full h-full flex items-center justify-center animate-in zoom-in-95 duration-500 pointer-events-none ${
                        isDragging ? 'transition-none' : 'transition-transform duration-200'
                    }`}
                    style={isDragging ? { transform: `translateX(${dragOffset}px)` } : undefined}
                >
                    <img
                        src={screenshots[currentIndex]}
                        alt={`Screenshot ampliada ${currentIndex + 1}`}
                        draggable={false}
                        className="max-w-full max-h-full object-contain rounded-vj shadow-[0_0_80px_rgba(0,0,0,0.9)] border border-vj-border pointer-events-auto"
                    />
                </div>
            </div>

            {/* Counter */}
            <div className="fixed bottom-8 left-0 right-0 text-center pointer-events-none" aria-live="polite">
                <span className="inline-flex items-center rounded-vj-sm bg-vj-bg-deep/90 text-vj-text border border-vj-border backdrop-blur-md px-5 py-2 text-xs uppercase tracking-[0.2em] font-black">
                    {currentIndex + 1} / {screenshots.length}
                </span>
            </div>
        </div>
    );

    return createPortal(lightboxContent, document.body);
};

export default ScreenshotLightbox;

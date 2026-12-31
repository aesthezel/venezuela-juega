import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';

export interface UseSwipeGestureOptions {
    /** Called when the user swipes right-to-left (typically "next slide"). */
    onSwipeLeft?: () => void;
    /** Called when the user swipes left-to-right (typically "previous slide"). */
    onSwipeRight?: () => void;
    /** Disable swipe handling (e.g. when there is only 1 slide). */
    disabled?: boolean;
    /** Minimum horizontal distance in px to trigger a swipe (default: 40). */
    threshold?: number;
    /** Minimum velocity in px/ms for a quick flick to trigger a swipe (default: 0.35). */
    velocityThreshold?: number;
    /** Minimum px movement before locking to horizontal or vertical axis (default: 8). */
    lockThreshold?: number;
    /** Maximum live drag offset in px returned while dragging (default: 160). */
    maxDragOffset?: number;
    /** Optional resistance factor applied to live dragOffset (default: 0.85). */
    resistance?: number;
}

export interface SwipeGestureHandlers {
    onTouchStart: (e: JSX.TargetedTouchEvent<HTMLElement>) => void;
    onTouchMove: (e: JSX.TargetedTouchEvent<HTMLElement>) => void;
    onTouchEnd: (e: JSX.TargetedTouchEvent<HTMLElement>) => void;
    onTouchCancel: () => void;
    onClickCapture: (e: JSX.TargetedMouseEvent<HTMLElement>) => void;
}

export interface UseSwipeGestureResult {
    /** Spread these handlers onto the swipeable container element. */
    swipeHandlers: SwipeGestureHandlers;
    /** Current horizontal drag offset in px while actively swiping (0 when idle). */
    dragOffset: number;
    /** True while the user is actively dragging horizontally. */
    isDragging: boolean;
    /** True while any touch is active on the container (useful to pause autoplay). */
    isTouching: boolean;
}

const CLICK_SUPPRESSION_MS = 350;
const MIN_FLICK_DISTANCE = 20;

/**
 * Reusable touch swipe gesture hook for carousels, sliders, lightboxes, and drawers.
 *
 * Features:
 * - Axis locking: distinguishes horizontal swipes from vertical page scrolling.
 * - Velocity-aware: supports both distance-based drags and quick flicks.
 * - Live drag offset: exposes `dragOffset` and `isDragging` for smooth visual feedback.
 * - Click suppression: prevents accidental clicks on cards/buttons right after a swipe.
 * - Multi-touch safe: ignores pinch-to-zoom gestures.
 */
export function useSwipeGesture({
    onSwipeLeft,
    onSwipeRight,
    disabled = false,
    threshold = 40,
    velocityThreshold = 0.35,
    lockThreshold = 8,
    maxDragOffset = 160,
    resistance = 0.85,
}: UseSwipeGestureOptions): UseSwipeGestureResult {
    const [dragOffset, setDragOffset] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [isTouching, setIsTouching] = useState(false);

    const stateRef = useRef<{
        active: boolean;
        startX: number;
        startY: number;
        lastX: number;
        startTime: number;
        axis: 'x' | 'y' | null;
        lastSwipeTimestamp: number;
    }>({
        active: false,
        startX: 0,
        startY: 0,
        lastX: 0,
        startTime: 0,
        axis: null,
        lastSwipeTimestamp: 0,
    });

    const rafIdRef = useRef<number | null>(null);
    const pendingDragOffsetRef = useRef<number | null>(null);

    const cancelPendingRaf = useCallback(() => {
        if (rafIdRef.current !== null && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(rafIdRef.current);
        }
        rafIdRef.current = null;
        pendingDragOffsetRef.current = null;
    }, []);

    useEffect(() => () => cancelPendingRaf(), [cancelPendingRaf]);

    const resetDrag = useCallback(() => {
        cancelPendingRaf();
        stateRef.current.active = false;
        stateRef.current.axis = null;
        setIsTouching(false);
        setIsDragging(false);
        setDragOffset(0);
    }, [cancelPendingRaf]);

    const onTouchStart = useCallback(
        (e: JSX.TargetedTouchEvent<HTMLElement>) => {
            if (disabled || e.touches.length !== 1) return;
            const touch = e.touches[0];
            stateRef.current.active = true;
            stateRef.current.startX = touch.clientX;
            stateRef.current.startY = touch.clientY;
            stateRef.current.lastX = touch.clientX;
            stateRef.current.startTime = Date.now();
            stateRef.current.axis = null;
            setIsTouching(true);
        },
        [disabled]
    );

    const onTouchMove = useCallback(
        (e: JSX.TargetedTouchEvent<HTMLElement>) => {
            const state = stateRef.current;
            if (disabled || !state.active) return;

            if (e.touches.length !== 1) {
                resetDrag();
                return;
            }

            const touch = e.touches[0];
            const dx = touch.clientX - state.startX;
            const dy = touch.clientY - state.startY;
            state.lastX = touch.clientX;

            if (state.axis === null) {
                const absX = Math.abs(dx);
                const absY = Math.abs(dy);
                if (absX < lockThreshold && absY < lockThreshold) {
                    return;
                }
                if (absX > absY) {
                    state.axis = 'x';
                    setIsDragging(true);
                } else {
                    state.axis = 'y';
                    return;
                }
            }

            if (state.axis === 'x') {
                const damped = dx * resistance;
                const clamped = Math.max(-maxDragOffset, Math.min(maxDragOffset, damped));
                if (typeof requestAnimationFrame === 'function') {
                    pendingDragOffsetRef.current = clamped;
                    if (rafIdRef.current === null) {
                        rafIdRef.current = requestAnimationFrame(() => {
                            rafIdRef.current = null;
                            const nextOffset = pendingDragOffsetRef.current;
                            pendingDragOffsetRef.current = null;
                            if (
                                nextOffset !== null &&
                                stateRef.current.active &&
                                stateRef.current.axis === 'x'
                            ) {
                                setDragOffset((prev) => (prev === nextOffset ? prev : nextOffset));
                            }
                        });
                    }
                } else {
                    setDragOffset((prev) => (prev === clamped ? prev : clamped));
                }
            }
        },
        [disabled, lockThreshold, maxDragOffset, resistance, resetDrag]
    );

    const onTouchEnd = useCallback(
        (e: JSX.TargetedTouchEvent<HTMLElement>) => {
            const state = stateRef.current;
            if (disabled || !state.active) {
                resetDrag();
                return;
            }

            const changedTouch = e.changedTouches?.[0];
            const endX = changedTouch ? changedTouch.clientX : state.lastX;
            const dx = endX - state.startX;
            const absDx = Math.abs(dx);
            const elapsed = Math.max(1, Date.now() - state.startTime);
            const velocity = absDx / elapsed;
            const wasHorizontal = state.axis === 'x';

            resetDrag();

            if (!wasHorizontal && absDx < threshold) {
                return;
            }

            // If user dragged horizontally at all, suppress the synthetic click that follows
            if (wasHorizontal && absDx > lockThreshold) {
                state.lastSwipeTimestamp = Date.now();
            }

            const meetsDistance = absDx >= threshold;
            const meetsFlick = absDx >= MIN_FLICK_DISTANCE && velocity >= velocityThreshold;

            if (meetsDistance || meetsFlick) {
                state.lastSwipeTimestamp = Date.now();
                if (dx < 0) {
                    onSwipeLeft?.();
                } else {
                    onSwipeRight?.();
                }
            }
        },
        [disabled, lockThreshold, onSwipeLeft, onSwipeRight, resetDrag, threshold, velocityThreshold]
    );

    const onTouchCancel = useCallback(() => {
        resetDrag();
    }, [resetDrag]);

    const onClickCapture = useCallback((e: JSX.TargetedMouseEvent<HTMLElement>) => {
        if (Date.now() - stateRef.current.lastSwipeTimestamp < CLICK_SUPPRESSION_MS) {
            e.preventDefault();
            e.stopPropagation();
        }
    }, []);

    return {
        swipeHandlers: {
            onTouchStart,
            onTouchMove,
            onTouchEnd,
            onTouchCancel,
            onClickCapture,
        },
        dragOffset,
        isDragging,
        isTouching,
    };
}

export default useSwipeGesture;

import { memo } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ensureEChartsRegistered, echarts, type EChartsCoreOption } from '../echartsSetup';

export interface EChartCanvasProps {
    option: EChartsCoreOption;
    heightClass?: string;
    minHeight?: number;
    ariaLabel?: string;
    lazy?: boolean;
    onItemClick?: (params: any) => void;
    interactiveCursor?: boolean;
}

export const EChartCanvas = memo(
    ({
        option,
        heightClass = 'h-[320px]',
        minHeight,
        ariaLabel,
        lazy = true,
        onItemClick,
        interactiveCursor = false,
    }: EChartCanvasProps) => {
        const containerRef = useRef<HTMLDivElement>(null);
        const chartRef = useRef<echarts.ECharts | null>(null);
        const clickHandlerRef = useRef(onItemClick);
        clickHandlerRef.current = onItemClick;

        const [shouldMount, setShouldMount] = useState(!lazy);

        useEffect(() => {
            if (shouldMount) return;
            const node = containerRef.current;
            if (!node || typeof IntersectionObserver === 'undefined') {
                setShouldMount(true);
                return;
            }
            const observer = new IntersectionObserver(
                (entries) => {
                    if (entries.some((entry) => entry.isIntersecting)) {
                        setShouldMount(true);
                        observer.disconnect();
                    }
                },
                { rootMargin: '260px 0px' }
            );
            observer.observe(node);
            return () => observer.disconnect();
        }, [shouldMount]);

        useEffect(() => {
            if (!shouldMount) return;
            const node = containerRef.current;
            if (!node) return;

            ensureEChartsRegistered();

            const instance = echarts.init(node, undefined, { renderer: 'canvas' });
            chartRef.current = instance;

            const handleClick = (params: any) => {
                clickHandlerRef.current?.(params);
            };
            instance.on('click', handleClick);

            let resizeObserver: ResizeObserver | null = null;
            const handleResize = () => {
                if (chartRef.current && !chartRef.current.isDisposed()) {
                    chartRef.current.resize();
                }
            };

            if (typeof ResizeObserver !== 'undefined') {
                resizeObserver = new ResizeObserver(handleResize);
                resizeObserver.observe(node);
            } else {
                window.addEventListener('resize', handleResize);
            }

            return () => {
                if (resizeObserver) {
                    resizeObserver.disconnect();
                } else {
                    window.removeEventListener('resize', handleResize);
                }
                instance.off('click', handleClick);
                instance.dispose();
                chartRef.current = null;
            };
        }, [shouldMount]);

        useEffect(() => {
            const instance = chartRef.current;
            if (!instance || instance.isDisposed()) return;

            const reducedMotion =
                typeof window !== 'undefined' &&
                typeof window.matchMedia === 'function' &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;

            instance.setOption(
                {
                    animation: !reducedMotion,
                    animationDuration: reducedMotion ? 0 : 520,
                    animationEasing: 'cubicOut',
                    ...option,
                },
                { notMerge: true, lazyUpdate: true }
            );
        }, [option, shouldMount]);

        return (
            <div
                ref={containerRef}
                className={`w-full ${heightClass} ${interactiveCursor ? 'cursor-pointer' : ''}`}
                style={minHeight ? { minHeight: `${minHeight}px` } : undefined}
                role="img"
                aria-label={ariaLabel}
            />
        );
    }
);

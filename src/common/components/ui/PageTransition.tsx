import { ComponentChildren } from 'preact';

interface PageTransitionProps {
    children: ComponentChildren;
    className?: string;
}

/**
 * Lightweight page wrapper. Avoids starting routes at `opacity: 0` for 300-400ms
 * so header section switches feel instantaneous.
 */
const PageTransition = ({ children, className = '' }: PageTransitionProps) => (
    <div className={`w-full ${className}`}>
        {children}
    </div>
);

export default PageTransition;

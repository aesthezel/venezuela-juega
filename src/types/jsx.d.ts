import 'preact';

declare module 'preact' {
    namespace JSX {
        interface IntrinsicElements {
            'emoji-picker': JSX.HTMLAttributes<HTMLElement> & {
                locale?: string;
                'data-source'?: string;
            };
        }
    }
}

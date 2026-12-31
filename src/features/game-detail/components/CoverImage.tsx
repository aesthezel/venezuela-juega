import { JSX } from 'preact/jsx-runtime';
import { useEffect, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGamepad } from '@fortawesome/free-solid-svg-icons';

interface CoverImageProps {
  src?: string;
  alt: string;
  className?: string; // Class for the non-image placeholder or container if needed
  imgClassName?: string; // Class for the image element itself
  width?: string | number;
  height?: string | number;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
  fetchpriority?: 'high' | 'low' | 'auto';
}

const CoverImage = ({
  src,
  alt,
  className = '',
  imgClassName = '',
  width,
  height,
  loading = 'lazy',
  decoding = 'async',
  fetchpriority = 'auto',
}: CoverImageProps): JSX.Element => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const handleError = () => {
    setHasError(true);
  };

  if (src && src.trim() !== '' && !hasError) {
    return (
      <img
        src={src}
        alt={alt}
        className={imgClassName || className}
        loading={loading}
        decoding={decoding}
        fetchpriority={fetchpriority}
        onError={handleError}
        width={width}
        height={height}
      />
    );
  }

  // Placeholder neutro con icono
  return (
    <div
      className={className}
      aria-label={alt}
      role="img"
      style={{
        backgroundColor: 'var(--vj-surface-2, #23252D)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--vj-muted, #7C7F8C)',
        userSelect: 'none',
        minHeight: '250px',
      }}
    >
      <FontAwesomeIcon icon={faGamepad} className="text-3xl opacity-60" aria-hidden="true" />
    </div>
  );
};

export default CoverImage;
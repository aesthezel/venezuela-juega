import { memo } from 'preact/compat';
import { useState, useEffect, useRef, useCallback, useMemo } from 'preact/hooks';
import { Game } from '@/types';
import { useGameStats } from '@/hooks';
import { useFireflyPresence } from '@/hooks/FireflyContext';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart as faHeartSolid } from '@fortawesome/free-solid-svg-icons';
import { faHeart as faHeartReg } from '@fortawesome/free-regular-svg-icons';
import { CoverImage, StatusBadge } from '@/components';
import { trackGameCardClick } from '@/utils/analytics';
import { getTrailerInfo } from '@/utils';

interface GameListProps {
  games: Game[];
  onGameClick: (game: Game) => void;
}

const INITIAL_GAMES_TO_SHOW = 12;
const GAMES_TO_LOAD_ON_SCROLL = 10;
const HOVER_TRAILER_DEBOUNCE_MS = 400;

interface GameRowItemProps {
  game: Game;
  idx: number;
  onGameClick: (game: Game) => void;
}

const GameRowItem = memo(({ game, idx, onGameClick }: GameRowItemProps) => {
  const { totalHearts, hasLiked, toggleLike, isReady } = useGameStats(game.slug);
  const fireflyCount = useFireflyPresence(game.slug);

  const [isHovered, setIsHovered] = useState(false);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trailerInfo = useMemo(() => getTrailerInfo(game.trailerUrl), [game.trailerUrl]);
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) {
        clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
    };
  }, []);

  const handleMouseEnter = useCallback(() => {
    if (!trailerInfo || prefersReducedMotion) return;
    if (hoverTimerRef.current !== null) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      hoverTimerRef.current = null;
      setIsHovered(true);
    }, HOVER_TRAILER_DEBOUNCE_MS);
  }, [trailerInfo, prefersReducedMotion]);

  const handleMouseLeave = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setIsHovered(false);
  }, []);

  const handleToggleLike = (e: MouseEvent) => {
    e.stopPropagation();
    toggleLike();
  };

  const likeButtonLabel = !isReady
    ? `Iniciando conexión…${totalHearts > 0 ? ` · ${totalHearts}` : ''}`
    : `${hasLiked ? `Quitar me gusta a ${game.title}` : `Dar me gusta a ${game.title}`}${totalHearts > 0 ? ` · ${totalHearts}` : ''}`;

  const handleRowOpen = () => {
    trackGameCardClick({ slug: game.slug, title: game.title }, idx, 'list');
    onGameClick(game);
  };

  return (
    <article
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`game-list-row [content-visibility:auto] [contain-intrinsic-size:0_80px] w-full text-left transition-colors rounded-vj p-3 flex gap-3 items-center group/row relative border focus-within:border-vj-yellow ${
        fireflyCount > 0
          ? 'bg-vj-surface border-vj-cyan/45'
          : 'bg-vj-surface border-vj-hairline hover:border-vj-border'
      }`}
    >
      <div className="relative h-16 w-28 flex-shrink-0 overflow-hidden rounded-vj-sm bg-vj-surface-2 border border-vj-border">
        <CoverImage
          src={game.imageUrl}
          alt={game.title}
          className="w-full h-full object-cover"
          imgClassName="w-full h-full object-cover"
        />
        {isHovered && !prefersReducedMotion && trailerInfo && (
          trailerInfo.type === 'youtube' ? (
            <iframe
              src={`https://www.youtube.com/embed/${trailerInfo.id}?autoplay=1&mute=1&controls=0&modestbranding=1&showinfo=0&loop=1&playlist=${trailerInfo.id}&rel=0`}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] pointer-events-none opacity-0 transition-opacity duration-700 max-w-none"
              allow="autoplay; encrypted-media"
              title={`${game.title} trailer`}
              onLoad={(e) => {
                if (e.target instanceof HTMLIFrameElement) {
                  e.target.classList.remove('opacity-0');
                  e.target.classList.add('opacity-100');
                }
              }}
            />
          ) : (
            <video
              src={trailerInfo.url}
              autoPlay
              muted
              loop
              playsInline
              className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-0 transition-opacity duration-700"
              onCanPlay={(e) => {
                if (e.target instanceof HTMLVideoElement) {
                  e.target.classList.remove('opacity-0');
                  e.target.classList.add('opacity-100');
                }
              }}
            />
          )
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <h3 id={`game-list-title-${game.id}`} className="min-w-0 truncate">
            <button
              type="button"
              onClick={handleRowOpen}
              className="max-w-full text-left text-base md:text-lg font-medium text-vj-text hover:text-vj-yellow truncate transition-colors cursor-pointer after:content-[''] after:absolute after:inset-0 after:z-10"
            >
              {game.title}
            </button>
          </h3>
          {game.isHighlighted && (
            <span className="shrink-0 relative z-20 pointer-events-none inline-flex items-center rounded-md border border-vj-yellow/40 bg-vj-bg-deep text-vj-yellow text-xs font-medium px-2 py-0.5">
              Destacado
            </span>
          )}
        </div>
        <div className="mt-1 text-sm text-vj-text-soft truncate">
          {game.genre?.join(' • ') || 'Género no especificado'}
        </div>
        <div className="mt-0.5 text-xs text-vj-muted truncate">
          {(game.platform?.length ? game.platform : ['Plataforma no especificada']).join(' • ')}
        </div>
      </div>

      <div className="flex items-center gap-3 ml-auto mr-1 shrink-0">
        {/* Firefly presence badge */}
        {fireflyCount > 0 && (
          <div className="relative z-20 pointer-events-none flex items-center gap-1.5 px-2 py-1 rounded-md bg-vj-bg-deep border border-vj-hairline">
            <span className="inline-flex rounded-full h-1.5 w-1.5 bg-vj-cyan" aria-hidden="true" />
            <span className="text-xs font-mono font-medium text-vj-text tabular-nums">{fireflyCount}</span>
          </div>
        )}
        <StatusBadge status={game.status} size="xs" variant="solid" className="relative z-20 pointer-events-none" />
        <button
          type="button"
          onClick={isReady ? handleToggleLike : undefined}
          disabled={!isReady}
          aria-pressed={hasLiked}
          aria-label={likeButtonLabel}
          className={`relative z-20 vj-hit-44 min-h-[40px] min-w-[40px] flex items-center justify-center gap-1.5 transition-colors duration-150 px-2.5 rounded-vj-sm ${
            hasLiked ? 'text-vj-red bg-vj-red/12 hover:bg-vj-red/18' : 'text-vj-text-soft hover:text-vj-text hover:bg-vj-surface-2'
          } ${!isReady ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
          title={!isReady ? "Iniciando conexión..." : (hasLiked ? "Quitar me gusta" : "Me gusta")}
        >
          <span className="text-xs font-mono font-medium tabular-nums" aria-hidden="true">{totalHearts > 0 ? totalHearts : ''}</span>
          <FontAwesomeIcon
            icon={hasLiked ? faHeartSolid : faHeartReg}
            aria-hidden="true"
            className="text-sm"
          />
        </button>
      </div>
    </article>
  );
});

const GameList = ({ games, onGameClick }: GameListProps) => {
  const [displayedCount, setDisplayedCount] = useState(INITIAL_GAMES_TO_SHOW);

  const listRef = useRef<HTMLDivElement | null>(null);
  const prevGamesSignatureRef = useRef<string>('');
  const observer = useRef<IntersectionObserver | null>(null);
  const loadingMoreRef = useRef<boolean>(false);

  useEffect(() => {
    const signature = games.map(g => g.id).join('|');
    if (signature !== prevGamesSignatureRef.current) {
      prevGamesSignatureRef.current = signature;
      setDisplayedCount(INITIAL_GAMES_TO_SHOW);
    }
  }, [games]);

  const gamesToShow = games.slice(0, displayedCount);

  // Carga incremental con IntersectionObserver
  const loadMoreRef = useCallback((node: HTMLDivElement | null) => {
    if (observer.current) {
      observer.current.disconnect();
      observer.current = null;
    }
    if (!node) return;

    observer.current = new IntersectionObserver(
      (entries) => {
        const visible = entries.some(e => e.isIntersecting);
        if (!visible) return;
        if (!loadingMoreRef.current && displayedCount < games.length) {
          loadingMoreRef.current = true;
          setDisplayedCount(prev => Math.min(prev + GAMES_TO_LOAD_ON_SCROLL, games.length));
        }
      },
      { root: null, rootMargin: '0px 0px 400px 0px', threshold: 0.01 }
    );
    observer.current.observe(node);
  }, [displayedCount, games.length]);

  useEffect(() => {
    loadingMoreRef.current = false;
  }, [displayedCount]);

  if (games.length === 0) {
    return (
      <div className="bg-vj-surface border border-vj-border/60 rounded-vj shadow-sm flex flex-col items-center justify-center h-full p-12 text-center">
        <h2 className="text-2xl font-bold text-vj-text mb-2">No se encontraron juegos</h2>
        <p className="text-vj-text-soft">Intenta ajustar tus filtros de búsqueda.</p>
      </div>
    );
  }

  const hasMoreGames = displayedCount < games.length;

  return (
    <>
      <div ref={listRef} className="space-y-3">
        {gamesToShow.map((game, idx) => (
          <GameRowItem key={game.id} game={game} idx={idx} onGameClick={onGameClick} />
        ))}
      </div>

      {hasMoreGames && (
        <div ref={loadMoreRef} className="text-center p-8">
          <p className="text-vj-cyan text-sm font-bold animate-pulse motion-reduce:animate-none">Cargando más juegos...</p>
        </div>
      )}
    </>
  );
};

export default GameList;
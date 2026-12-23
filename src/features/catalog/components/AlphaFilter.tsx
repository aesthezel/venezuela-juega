import { h } from 'preact';

interface AlphaFilterProps {
  activeAlpha: string | null; // null === all
  onAlphaChange: (value: string | null) => void;
  className?: string;
}

const letters = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)); // A-Z
const keys = ['#', ...letters];

const AlphaFilter = ({ activeAlpha, onAlphaChange, className }: AlphaFilterProps) => {
  return (
    <div className={`w-full ${className || ''}`}>
      <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label="Filtrar por inicial del título">
        <button
          type="button"
          onClick={() => onAlphaChange(null)}
          className={`min-h-[40px] px-3 vj-hit-44 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer ${
            activeAlpha === null
              ? 'bg-vj-yellow text-vj-ink border-vj-yellow font-semibold'
              : 'bg-vj-surface-2 text-vj-text-soft border-vj-border/70 hover:border-vj-cyan hover:text-vj-text'
          }`}
          title="Mostrar todos"
          aria-pressed={activeAlpha === null}
          aria-label="Mostrar todos los juegos"
        >
          Todos
        </button>

        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onAlphaChange(k)}
            className={`w-10 h-10 vj-hit-44 rounded-vj-sm border text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
              activeAlpha === k
                ? 'bg-vj-yellow text-vj-ink border-vj-yellow font-semibold'
                : 'bg-vj-surface-2 text-vj-text-soft border-vj-border/70 hover:border-vj-cyan hover:text-vj-text'
            }`}
            aria-pressed={activeAlpha === k}
            aria-label={k === '#' ? 'Filtrar juegos que empiezan por números o símbolos' : `Filtrar juegos que empiezan por ${k}`}
            title={k === '#' ? 'Números o símbolos' : k}
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  );
};

export default AlphaFilter;
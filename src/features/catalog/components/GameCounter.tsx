interface GameCounterProps {
    filteredCount: number;
    totalCount: number;
}

const GameCounter = ({ filteredCount, totalCount }: GameCounterProps) => {
    const message = filteredCount === totalCount
        ? `Mostrando ${totalCount} juegos encontrados`
        : `Mostrando ${filteredCount} de ${totalCount} juegos`;

    if (totalCount === 0) {
        return null;
    }

    return (
        <div className="text-center my-8">
            <p className="text-sm font-mono text-vj-muted bg-vj-surface border border-vj-hairline inline-block px-4 py-2 rounded-vj-sm tabular-nums">
                {message}
            </p>
        </div>
    );
};

export default GameCounter;
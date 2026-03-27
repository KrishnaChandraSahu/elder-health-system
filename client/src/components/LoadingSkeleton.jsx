const LoadingSkeleton = ({ rows = 4, columns = 4 }) => {
  return (
    <div className="animate-pulse space-y-3">
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div
          key={`row-${rowIdx}`}
          className="grid gap-3"
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: columns }).map((_, colIdx) => (
            <div
              key={`col-${rowIdx}-${colIdx}`}
              className="h-6 rounded bg-slate-200/80"
            />
          ))}
        </div>
      ))}
    </div>
  );
};

export default LoadingSkeleton;

// A placeholder while something loads.
function Skeleton({ className = "h-40" }) {
  return <div role="status" aria-label="Loading" className={`animate-pulse rounded-lg bg-raised ${className}`} />;
}

export default Skeleton;

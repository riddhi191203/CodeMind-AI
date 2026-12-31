// What a list or panel shows when there is nothing in it yet.
function EmptyState({ icon: Icon, title, children, className = "" }) {
  return (
    <div className={`panel px-6 py-12 text-center ${className}`}>
      {Icon && <Icon size={28} className="mx-auto text-subtle" />}
      <h2 className="mt-3 text-base font-semibold text-fg">{title}</h2>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</p>}
    </div>
  );
}

export default EmptyState;

function BarList({ items, labels = {} }) {
  const max = Math.max(...items.map((item) => item.count));

  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.name} className="grid grid-cols-[110px_1fr_32px] items-center gap-3 text-sm" title={`${item.count} reports`}>
          <span className="truncate text-slate-300">{labels[item.name] || item.name}</span>
          <span className="h-3">
            <span className="block h-full rounded-r bg-[#9085e9]" style={{ width: `${(item.count / max) * 100}%` }} />
          </span>
          <span className="text-right font-bold text-white">{item.count}</span>
        </li>
      ))}
    </ul>
  );
}

export default BarList;

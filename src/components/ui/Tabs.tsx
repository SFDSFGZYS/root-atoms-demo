"use client";

export interface TabItem<T extends string> {
  id: T;
  label: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
}: {
  items: Array<TabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-0.5 rounded-md border border-graphite-700 bg-graphite-900 p-0.5"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={value === item.id}
          onClick={() => onChange(item.id)}
          className={`rounded px-2.5 py-1 text-xs transition-colors ${
            value === item.id
              ? "bg-graphite-700 text-cream-100"
              : "text-graphite-300 hover:text-cream-100"
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

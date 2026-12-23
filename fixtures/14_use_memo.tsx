import { useMemo } from "react";

export function FilteredSum({ items, factor }) {
  const total = useMemo(() => items.length * factor, [items, factor]);
  return <div>Total: {total}</div>;
}

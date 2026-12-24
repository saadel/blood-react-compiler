import { useCallback, useMemo, useState } from "react";

let childRenders = 0;
let childAllocations = 0;
let lastChildView: unknown = null;

function trackRender() {
  childRenders += 1;
}

function trackView(view: unknown) {
  if (view !== lastChildView) {
    lastChildView = view;
    childAllocations += 1;
  }
}

// Auto-memoized by brc: with stable props, `view` is returned from the cache
// on every parent render, so trackView sees the same JSX object reference.
export function MemoChild({
  title,
  items,
  onAction,
}: {
  title: string;
  items: string[];
  onAction: () => void;
}) {
  trackRender();
  const view = (
    <section className="card">
      <h2>{title}</h2>
      <p>{items.length} stable items</p>
      <button onClick={onAction}>Notify parent</button>
    </section>
  );
  trackView(view);
  return view;
}

// Sibling component using useMemo/useCallback (both unwrapped by brc) and a for loop list.
export function MemoList({ base }: { base: number }) {
  const [selected, setSelected] = useState(0);
  const scale = useMemo(() => base * 2, [base]);
  const pick = useCallback(() => setSelected(selected + 1), [selected]);

  const rows = [];
  for (let i = 0; i < 4; i++) {
    rows.push(
      <li key={i}>
        {base} x {i + 1} = {(i + 1) * scale}
      </li>,
    );
  }

  return (
    <section className="card">
      <h2>useMemo / useCallback + for loop</h2>
      <ul>{rows}</ul>
      <button onClick={pick}>Selected {selected} times</button>
    </section>
  );
}

// Sibling opted out via "use no memo": recomputes every render and reads the
// live counters so the cache reuse is visible in the UI.
export function NoMemoPanel() {
  "use no memo";
  return (
    <section className="card">
      <h2>Opted out: "use no memo"</h2>
      <p>MemoChild renders: {childRenders}</p>
      <p>MemoChild JSX allocations: {childAllocations}</p>
      <p>Click "Parent rerender" — renders go up, allocations stay at 1.</p>
    </section>
  );
}

export default function App() {
  const [clicks, setClicks] = useState(0);
  const items = useMemo(() => ["alpha", "beta", "gamma"], []);
  const handleAction = useCallback(() => setClicks((value) => value + 1), []);

  return (
    <main>
      <h1>brc v0.4 + Vite + React 19</h1>
      <button onClick={() => setClicks(clicks + 1)}>
        Parent rerender: {clicks}
      </button>
      <MemoChild title="Stable child" items={items} onAction={handleAction} />
      <MemoList base={3} />
      <NoMemoPanel />
    </main>
  );
}

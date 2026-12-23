#!/usr/bin/env python3
"""Generate 600 realistic TSX components (~55-95 lines each) for 3-way benchmarking."""
import os
import random

OUT_DIR = os.path.join(os.path.dirname(__file__), "corpus")
COUNT = 600

DOMAINS = [
    ("Order", "orders", "total", "status", "customer"),
    ("Invoice", "invoices", "amount", "paid", "client"),
    ("Product", "products", "price", "inStock", "category"),
    ("Ticket", "tickets", "priority", "open", "assignee"),
    ("User", "users", "score", "active", "role"),
    ("Project", "projects", "budget", "archived", "owner"),
    ("Deploy", "deploys", "duration", "healthy", "region"),
    ("Alert", "alerts", "severity", "muted", "service"),
    ("Report", "reports", "pages", "ready", "author"),
    ("Metric", "metrics", "value", "stale", "unit"),
]

def gen_component(idx: int, rng: random.Random) -> str:
    ent, plural, num_field, bool_field, str_field = DOMAINS[idx % len(DOMAINS)]
    variant = idx % 3
    name = f"{ent}Panel{idx}"
    css_prefix = ent.lower()
    tax_or_scale = rng.choice([2, 3, 5, 10, 100])
    pad = rng.choice([8, 12, 16, 20, 24])
    accent = rng.choice(["blue", "emerald", "amber", "slate", "rose", "indigo"])
    label_text = f"{ent} #{idx}"

    if variant == 0:
        return f"""import {{ useState, useEffect }} from "react";

interface {name}Props {{
  id: string;
  title: string;
  subtitle: string;
  {num_field}: number;
  {bool_field}: boolean;
  {str_field}: string;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  accent?: string;
}}

const BASE_CLASS_{idx} = "{css_prefix}-panel";
const SCALE_{idx} = {tax_or_scale};

export function {name}({{
  id,
  title,
  subtitle,
  {num_field},
  {bool_field},
  {str_field},
  onSelect,
  onDelete,
  accent = "{accent}",
}}: {name}Props) {{
  const [expanded, setExpanded] = useState<boolean>(false);
  const [clicks, setClicks] = useState<number>(0);

  useEffect(() => {{
    document.title = title;
  }}, [title]);

  const heading = title + " — " + subtitle;
  const computed = {num_field} * SCALE_{idx} + clicks;
  const badgeText = {bool_field} ? "Active" : "Paused";
  const cardStyle = {{
    borderColor: {bool_field} ? accent : "gray",
    padding: {pad},
    opacity: {bool_field} ? 1 : 0.75,
  }};
  const metaStyle = {{
    fontSize: 12,
    gap: {pad // 2},
  }};
  const tags = [{str_field}, badgeText, "{label_text}"];

  const handleToggle = () => {{
    setExpanded(!expanded);
    setClicks(clicks + 1);
  }};
  const handleSelect = () => onSelect(id);
  const handleDelete = () => onDelete(id);

  if (!{bool_field} && !expanded) {{
    return (
      <div className={{BASE_CLASS_{idx}}} style={{cardStyle}}>
        <span className="muted">{{heading}}</span>
        <button onClick={{handleToggle}}>Show</button>
      </div>
    );
  }}

  return (
    <section className={{BASE_CLASS_{idx}}} style={{cardStyle}}>
      <header className="panel-header">
        <div>
          <h2>{{heading}}</h2>
          <p className="subtitle">{{{str_field}}}</p>
        </div>
        <span className="badge">{{badgeText}}</span>
      </header>
      <div className="panel-body" style={{metaStyle}}>
        <div className="metric">
          <span className="label">Value</span>
          <strong>{{computed}}</strong>
        </div>
        <div className="metric">
          <span className="label">Clicks</span>
          <strong>{{clicks}}</strong>
        </div>
        <TagList items={{tags}} />
      </div>
      <footer className="panel-footer">
        <button onClick={{handleToggle}}>Toggle</button>
        <button onClick={{handleSelect}}>Open</button>
        <button onClick={{handleDelete}}>Remove</button>
      </footer>
    </section>
  );
}}
"""
    elif variant == 1:
        return f"""import {{ useState, useMemo, useCallback }} from "react";

type {name}Row = {{
  id: string;
  label: string;
  weight: number;
}};

interface {name}Props {{
  rows: {name}Row[];
  query: string;
  {str_field}: string;
  {bool_field}: boolean;
  onPick: (id: string) => void;
}}

const EMPTY_LABEL_{idx} = "No {plural} matched";
const WEIGHT_FACTOR_{idx} = {tax_or_scale};

export const {name} = ({{
  rows,
  query,
  {str_field},
  {bool_field},
  onPick,
}}: {name}Props) => {{
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [selectedId, setSelectedId] = useState<string>("");

  const normalizedQuery = query.trim();
  const visibleCount = useMemo(() => rows.length * WEIGHT_FACTOR_{idx}, [rows]);
  const handlePick = useCallback((id: string) => {{
    setSelectedId(id);
    onPick(id);
  }}, [onPick]);

  const wrapperStyle = {{
    padding: {pad},
    borderRadius: 8,
    accentColor: "{accent}",
  }};
  const headerInfo = {{
    title: "{label_text}",
    owner: {str_field},
    count: visibleCount,
    asc: sortAsc,
  }};
  const summaryParts = [normalizedQuery, {str_field}, selectedId];

  const handleSort = () => setSortAsc(!sortAsc);

  if (!{bool_field}) {{
    return (
      <div className="{css_prefix}-disabled" style={{wrapperStyle}}>
        <span>{{EMPTY_LABEL_{idx}}}</span>
      </div>
    );
  }}

  return (
    <article className="{css_prefix}-list" style={{wrapperStyle}}>
      <header className="list-head">
        <h3>{{{str_field}}} ({label_text})</h3>
        <button onClick={{handleSort}}>{{sortAsc ? "Asc" : "Desc"}}</button>
      </header>
      <div className="list-meta">
        <SummaryBar info={{headerInfo}} parts={{summaryParts}} />
        <span>Total: {{visibleCount}}</span>
      </div>
      <div className="list-body">
        <SelectedPreview active={{selectedId}} query={{normalizedQuery}} onPick={{handlePick}} />
      </div>
      <footer className="list-foot">
        <small>Active filter: {{normalizedQuery}}</small>
      </footer>
    </article>
  );
}};
"""
    else:
        return f"""import {{ useState, useEffect }} from "react";

interface {name}Props {{
  user: string;
  title: string;
  {num_field}: number;
  {bool_field}: boolean;
  {str_field}: string;
  onSave: (value: string) => void;
  onCancel: () => void;
}}

const DEFAULT_NOTE_{idx} = "{ent} note";
const LIMIT_{idx} = {tax_or_scale * 10};

export function {name}({{
  user,
  title,
  {num_field},
  {bool_field},
  {str_field},
  onSave,
  onCancel,
}}: {name}Props) {{
  const [draft, setDraft] = useState<string>(title);
  const [dirty, setDirty] = useState<boolean>(false);

  useEffect(() => {{
    document.title = draft;
  }}, [draft]);

  const overLimit = {num_field} > LIMIT_{idx};
  const statusText = overLimit ? "Over" : "Within";
  const displayName = user + " (" + {str_field} + ")";
  const panelStyle = {{
    padding: {pad},
    borderWidth: overLimit ? 2 : 1,
    color: overLimit ? "red" : "{accent}",
  }};
  const buttonRowStyle = {{
    gap: {pad // 2},
    opacity: dirty ? 1 : 0.6,
  }};
  const fields = [displayName, draft, statusText, DEFAULT_NOTE_{idx}];

  const handleSave = () => {{
    setDirty(false);
    onSave(draft);
  }};
  const handleReset = () => {{
    setDraft(title);
    setDirty(false);
  }};
  const handleCancel = () => onCancel();

  if (!{bool_field}) {{
    return (
      <div className="{css_prefix}-readonly" style={{panelStyle}}>
        <h3>{{title}}</h3>
        <p>{{displayName}}</p>
      </div>
    );
  }}

  return (
    <form className="{css_prefix}-editor" style={{panelStyle}}>
      <header className="editor-header">
        <h2>{{title}}</h2>
        <span>{{statusText}}</span>
      </header>
      <div className="editor-fields">
        <FieldPreview name="Author" value={{displayName}} />
        <FieldPreview name="Draft" value={{draft}} />
        <FieldPreview name="Limit" value={{LIMIT_{idx}}} />
        <MetaStrip values={{fields}} />
      </div>
      <div className="editor-actions" style={{buttonRowStyle}}>
        <button onClick={{handleSave}}>Save</button>
        <button onClick={{handleReset}}>Reset</button>
        <button onClick={{handleCancel}}>Cancel</button>
      </div>
    </form>
  );
}}
"""

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    rng = random.Random(42)
    total_bytes = 0
    total_lines = 0
    for i in range(COUNT):
        code = gen_component(i, rng)
        path = os.path.join(OUT_DIR, f"Comp_{i:04d}.tsx")
        with open(path, "w", encoding="utf-8") as f:
            f.write(code)
        total_bytes += len(code.encode("utf-8"))
        total_lines += code.count("\n")
    print(f"generated {COUNT} files, {total_lines} lines ({total_lines/COUNT:.1f} lines/file), {total_bytes} bytes ({total_bytes/COUNT:.0f} bytes/file)")

if __name__ == "__main__":
    main()

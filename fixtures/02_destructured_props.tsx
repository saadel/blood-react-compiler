interface BadgeProps {
  label: string;
  count?: number;
}

export function Badge({ label, count = 0 }: BadgeProps) {
  return <span className="badge">{label}: {count}</span>;
}

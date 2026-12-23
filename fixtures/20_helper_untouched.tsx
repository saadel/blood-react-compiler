export function formatPrice(n: number): string {
  return "$" + n;
}

export function Receipt({ amount }: { amount: number }) {
  const text = formatPrice(amount);
  return <div>{text}</div>;
}

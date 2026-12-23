export function TagRow({ first, second }) {
  const tags = [first, second, "default"];
  return <Tags items={tags} />;
}

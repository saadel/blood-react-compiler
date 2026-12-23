export function MergedScopes({ user }) {
  const header = <header>{user}</header>;
  const footer = <footer>{user}</footer>;
  return <div>{header}{footer}</div>;
}

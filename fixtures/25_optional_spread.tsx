export function SafeProfile({ user, ...rest }) {
  const name = user?.profile?.name ?? "Anonymous";
  return <div {...rest}>{name}</div>;
}

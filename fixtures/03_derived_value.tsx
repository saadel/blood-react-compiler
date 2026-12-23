export function FullName(props: { first: string; last: string }) {
  const full = props.first + " " + props.last;
  return <h1>{full}</h1>;
}

export function ActionButton({ id, onSelect }) {
  const handleClick = () => onSelect(id);
  return <button onClick={handleClick}>Select</button>;
}

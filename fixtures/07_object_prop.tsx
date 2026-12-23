export function StyledBox({ color, size }) {
  const style = { backgroundColor: color, width: size, height: size };
  return <div style={style} />;
}

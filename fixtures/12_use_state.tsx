import { useState } from "react";

export function Counter({ initial }) {
  const [count, setCount] = useState<number>(initial);
  const inc = () => setCount(count + 1);
  return <button onClick={inc}>Count: {count}</button>;
}

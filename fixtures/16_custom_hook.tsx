import { useState } from "react";

export function useCounter(start: number) {
  const [value, setValue] = useState(start);
  const reset = () => setValue(start);
  return { value, reset };
}

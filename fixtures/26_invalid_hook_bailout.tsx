import { useState } from "react";

export function BrokenConditionalHook({ flag }) {
  if (flag) {
    const [x, setX] = useState(0);
    return <span>{x}</span>;
  }
  return <span>off</span>;
}

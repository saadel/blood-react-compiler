import { useCallback } from "react";

export function SaveButton({ onSave, payload }) {
  const submit = useCallback(() => onSave(payload), [onSave, payload]);
  return <button onClick={submit}>Save</button>;
}

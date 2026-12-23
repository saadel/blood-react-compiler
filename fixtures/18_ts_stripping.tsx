import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  value: unknown;
};

export function TsStrip({ children, value }: Props): JSX.Element {
  const label = value as string;
  return <div data-label={label}>{children}</div>;
}

import type { ComponentProps } from "react";

/** Anchor that opens in a new tab. */
export function ExternalLink(props: Omit<ComponentProps<"a">, "target" | "rel">) {
  return <a target="_blank" rel="noopener" {...props} />;
}

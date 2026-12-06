import type { CSSProperties } from "react";

/** The design system's icon sizes, by the names of their tokens */
type IconSize = "xs" | "sm" | "md" | "lg";

/**
 * An icon's style, with the size it's given set as the property the design
 * system's CSS sizes icons from. Without a size, it takes the one the
 * component around it sets, or 24px
 */
const iconStyle = (
  size: IconSize | undefined,
  style: CSSProperties | undefined
): CSSProperties | undefined =>
  size
    ? // CSSProperties has no custom properties; this one is a CSS value
      ({
        "--terria-ds-icon-size": `var(--terria-ds-dimensions-icon-size-${size})`,
        ...style
      } as CSSProperties)
    : style;

export { iconStyle };
export type { IconSize };

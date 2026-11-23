import { clsx } from "clsx";
import type { ReactElement, ReactNode } from "react";
import "./SidePanelFrame.css";

type SidePanelFrameProps = {
  className?: string;
  children?: ReactNode;
};

/**
 * The side panel's glass frame, filling the space it's placed in, with its
 * contents stacked inside. A map that replaces the side panel puts its own
 * contents in it
 */
const SidePanelFrame = ({
  className,
  children
}: SidePanelFrameProps): ReactElement => (
  <div
    className={clsx(
      "tjs-side-panel-frame tds-stack tds-flex-gap-md tds-p-lg",
      className
    )}
  >
    {children}
  </div>
);

export { SidePanelFrame };
export type { SidePanelFrameProps };

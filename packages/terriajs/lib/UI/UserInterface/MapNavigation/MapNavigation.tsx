import { clsx } from "clsx";
import type { ReactElement } from "react";
import { ZoomControls } from "../../MapTools/Zoom/ZoomControls";
import "./MapNavigation.css";

type MapNavigationProps = {
  className?: string;
};

/**
 * The controls beside the map, in the design's column, each its own feature:
 * zoom, for now
 */
const MapNavigation = ({ className }: MapNavigationProps): ReactElement => (
  <div
    className={clsx(
      "tjs-map-navigation tds-stack tds-flex-gap-lg tds-items-end",
      className
    )}
  >
    <ZoomControls />
  </div>
);

export { MapNavigation };
export type { MapNavigationProps };

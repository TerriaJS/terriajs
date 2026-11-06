import { ButtonGroup } from "@terria/design-system";
import { clsx } from "clsx";
import type { ReactElement } from "react";
import { CompareToggle } from "../../MapTools/Compare/CompareToggle";
import { MeasureReadout } from "../../MapTools/Measure/MeasureReadout";
import { MeasureToggle } from "../../MapTools/Measure/MeasureToggle";
import { MyLocationButton } from "../../MapTools/MyLocation/MyLocationButton";
import { ZoomControls } from "../../MapTools/Zoom/ZoomControls";
import "./MapNavigation.css";

type MapNavigationProps = {
  className?: string;
};

/**
 * The controls beside the map, in the design's column: zoom, my location, and
 * the map's tools, each its own feature
 */
const MapNavigation = ({ className }: MapNavigationProps): ReactElement => (
  <div
    className={clsx(
      "tjs-map-navigation tds-stack tds-flex-gap-lg tds-items-end",
      className
    )}
  >
    <ZoomControls />
    <MyLocationButton />
    <ButtonGroup
      orientation="vertical"
      variant="secondary"
      className="tjs-map-navigation__tools"
    >
      <CompareToggle />
      <ButtonGroup.Separator />
      <MeasureToggle />
    </ButtonGroup>
    <MeasureReadout />
  </div>
);

export { MapNavigation };
export type { MapNavigationProps };

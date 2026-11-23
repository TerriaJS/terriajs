import { clsx } from "clsx";
import type { ReactElement } from "react";
import { ExploreDataButton } from "./ExploreDataButton";
import { SidePanelFrame } from "./SidePanelFrame";
import { UploadDataButton } from "./UploadDataButton";
import { Branding } from "../Branding/Branding";
import { LocationSearchBox } from "../../Search/Locations/LocationSearchBox";
import { Workbench } from "../../Workbench/Workbench";

type SidePanelProps = {
  /** The app's version, for its branding */
  version?: string;
  className?: string;
};

/**
 * The side panel, with its contents in the design's order: the map's branding,
 * location search, and adding data, over the map's datasets, which take the
 * rest of its height and scroll there
 */
const SidePanel = ({ version, className }: SidePanelProps): ReactElement => (
  <SidePanelFrame className={clsx("tjs-side-panel", className)}>
    <Branding version={version} />
    <LocationSearchBox />
    <div className="tds-row tds-flex-gap-sm">
      <ExploreDataButton className="tds-grow" />
      <UploadDataButton className="tds-grow" />
    </div>
    <Workbench />
  </SidePanelFrame>
);

export { SidePanel };
export type { SidePanelProps };

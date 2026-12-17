// First: the cascade layers' order, then the design system's base styles
import "../layerOrder";
import "./UserInterface.css";

import { clsx } from "clsx";
import type { ReactElement, ReactNode } from "react";
import type Terria from "../../Models/Terria";
import type ViewState from "../../ReactViewModels/ViewState";
import { ViewStateProvider } from "../../ReactViewModels/ViewStateContext";
import { ExplorerWindow } from "../DataExplorer/ExplorerWindow";
import { MapView } from "../MapView/MapView";
import { StoryPanel } from "../Stories/StoryPanel";
import { Splitter } from "../MapTools/Compare/Splitter";
import { MapNavigation } from "./MapNavigation/MapNavigation";
import { MenuBar } from "./MenuBar/MenuBar";
import { SidePanel } from "./SidePanel/SidePanel";
import { Slot } from "./Slots";
import { MapProgressBar } from "./MapProgressBar/MapProgressBar";

type UserInterfaceProps = {
  terria: Terria;
  viewState: ViewState;
  /** The app's own menu bar items, after TerriaJS's: links, menus, a user's avatar */
  menuItems?: ReactNode;
  /** The app's version, shown with its branding */
  version?: string;
  className?: string;
};

/**
 * The new user interface, built on the Terria design system: the map, with the
 * side panel and the map's controls floating over it. A map turns it on with the
 * `experimentalNewUi` config parameter
 */
const UserInterface = ({
  terria,
  viewState,
  menuItems,
  version,
  className
}: UserInterfaceProps): ReactElement => (
  <ViewStateProvider viewState={viewState}>
    <div className={clsx("tjs-user-interface", className)}>
      <main className="tjs-user-interface__map">
        <MapView viewer={terria.mainViewer} />
        <MapProgressBar className="tjs-user-interface__map-progress" />
      </main>
      <Splitter />
      <aside className="tjs-user-interface__side-panel">
        <Slot name="SidePanel" defaultComponent={SidePanel} version={version} />
      </aside>
      <div className="tjs-user-interface__controls tds-stack tds-flex-gap-2xl tds-items-end">
        <Slot name="MenuBar" defaultComponent={MenuBar}>
          {menuItems}
        </Slot>
        <MapNavigation />
      </div>
      <ExplorerWindow />
      <Slot name="StoryPanel" defaultComponent={StoryPanel} />
    </div>
  </ViewStateProvider>
);

export { UserInterface };
export type { UserInterfaceProps };

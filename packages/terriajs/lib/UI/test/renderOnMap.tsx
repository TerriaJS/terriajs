import type { ReactElement } from "react";
import { render } from "vitest-browser-react";
import { ViewStateProvider } from "../../ReactViewModels/ViewStateContext";
import { MapView } from "../MapView/MapView";
import { createTerria, waitForMap } from "./terria";

/**
 * Renders `ui` over the 2D map, drawn, as the UI lays controls over it, for
 * a feature that works on the map
 */
export const renderOnMap = async (
  ui: ReactElement,
  options?: Parameters<typeof createTerria>[1]
) => {
  const { terria, viewState } = createTerria("2d", options);
  const screen = await render(
    <ViewStateProvider viewState={viewState}>
      <div style={{ position: "relative", width: 800, height: 400 }}>
        <MapView viewer={terria.mainViewer} />
        {/* A layer over the map, the same size, as the shell gives its
            controls: under the map's own positioned panes otherwise */}
        <div style={{ position: "absolute", inset: 0 }}>{ui}</div>
      </div>
    </ViewStateProvider>
  );
  await waitForMap(terria);
  return { terria, viewState, screen };
};

import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import {
  Category,
  ViewAction
} from "../../../../Core/Analytics/analyticEvents";
import { ViewStateProvider } from "../../../../ReactViewModels/ViewStateContext";
import { recordingAnalytics } from "../../../test/analytics";
import { expectClassNames } from "../../../test/expectClassNames";
import { renderOnMap } from "../../../test/renderOnMap";
import { createTerria } from "../../../test/terria";
import { ZoomControls } from "../ZoomControls";

describe("ZoomControls", () => {
  it("zooms the map in and out, and logs it", async () => {
    const { analytics, events } = recordingAnalytics();
    const { terria, screen } = await renderOnMap(<ZoomControls />, {
      analytics
    });
    const map = terria.leaflet?.map;
    map?.setZoom(5, { animate: false });
    // Leaflet ignores a zoom while the last one's still animating
    const zoomed = () => new Promise((done) => map?.once("zoomend", done));

    const zoomedIn = zoomed();
    await userEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    await zoomedIn;
    expect(map?.getZoom()).toBe(6);

    const zoomedOut = zoomed();
    await userEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    await zoomedOut;
    expect(map?.getZoom()).toBe(5);

    expect(events).toEqual([
      [Category.view, ViewAction.zoomIn],
      [Category.view, ViewAction.zoomOut]
    ]);
  });

  it("flies back to the home view, and logs it", async () => {
    const { analytics, events } = recordingAnalytics();
    const { terria, screen } = await renderOnMap(<ZoomControls />, {
      analytics
    });
    const map = terria.leaflet?.map;
    await terria.currentViewer.zoomTo(terria.mainViewer.homeCamera, 0);
    const home = { centre: map?.getCenter(), zoom: map?.getZoom() };
    // Well away from home, zoomed in
    map?.setView([-60, 60], 8, { animate: false });

    await userEvent.click(screen.getByRole("button", { name: "Reset zoom" }));

    // The flight home takes a second and a half
    await expect
      .poll(
        () => [
          map?.getCenter().equals(home.centre ?? [-60, 60], 0.01),
          map?.getZoom()
        ],
        { timeout: 5_000 }
      )
      .toEqual([true, home.zoom]);
    expect(events).toEqual([[Category.view, ViewAction.reset]]);
  });

  it("is left out when the map's config hides it", async () => {
    const { terria, screen } = await renderOnMap(<ZoomControls />);
    runInAction(() => terria.elements.set("zoom", { visible: false }));

    await expect
      .element(screen.getByRole("button", { name: "Zoom in" }))
      .not.toBeInTheDocument();
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <ZoomControls className={className} />
        </ViewStateProvider>
      ),
      "tjs-zoom-controls"
    );
  });
});

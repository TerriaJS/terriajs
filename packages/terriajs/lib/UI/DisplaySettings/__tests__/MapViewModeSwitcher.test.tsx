import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../test/expectClassNames";
import { renderOnMap } from "../../test/renderOnMap";
import { createTerria } from "../../test/terria";
import { MapViewModeSwitcher } from "../MapViewModeSwitcher";

describe("MapViewModeSwitcher", () => {
  it("switches the map between 2D and 3D", async () => {
    const { terria, screen } = await renderOnMap(<MapViewModeSwitcher />);
    const mapView = screen.getByRole("radiogroup", { name: "Map View" });
    await expect
      .element(mapView.getByRole("radio", { name: "2D" }))
      .toBeChecked();

    await userEvent.click(mapView.getByRole("radio", { name: "3D Smooth" }));

    await expect.poll(() => terria.currentViewer.type).toBe("Cesium");
    expect(terria.mainViewer.viewerOptions.useTerrain).toBe(false);
    await expect
      .element(mapView.getByRole("radio", { name: "3D Smooth" }))
      .toBeChecked();

    await userEvent.click(mapView.getByRole("radio", { name: "2D" }));

    await expect.poll(() => terria.currentViewer.type).toBe("Leaflet");
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <MapViewModeSwitcher className={className} />
        </ViewStateProvider>
      ),
      "tjs-map-view-mode-switcher"
    );
  });
});

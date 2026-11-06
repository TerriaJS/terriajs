import { describe, expect, it } from "vitest";
import { ViewStateProvider } from "../../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../../test/expectClassNames";
import { renderOnMap } from "../../../test/renderOnMap";
import { createTerria } from "../../../test/terria";
import { MapNavigation } from "../MapNavigation";

describe("MapNavigation", () => {
  it("places zoom, my location, then the map's tools, in the design's order", async () => {
    const { screen } = await renderOnMap(<MapNavigation />);

    await expect
      .element(screen.getByRole("button", { name: "Zoom in" }))
      .toBeVisible();
    expect(
      screen
        .getByRole("button")
        .elements()
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual([
      "Zoom in",
      "Reset zoom",
      "Zoom out",
      "Centre map at your current location",
      "Compare",
      "Measure distance between locations"
    ]);
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <MapNavigation className={className} />
        </ViewStateProvider>
      ),
      "tjs-map-navigation"
    );
  });
});

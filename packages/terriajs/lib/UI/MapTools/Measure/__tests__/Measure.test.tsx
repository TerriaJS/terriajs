import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import Cartographic from "terriajs-cesium/Source/Core/Cartographic";
import Ellipsoid from "terriajs-cesium/Source/Core/Ellipsoid";
import { userEvent } from "vitest/browser";
import PickedFeatures from "../../../../Map/PickedFeatures/PickedFeatures";
import type Terria from "../../../../Models/Terria";
import { ViewStateProvider } from "../../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../../test/expectClassNames";
import { renderOnMap } from "../../../test/renderOnMap";
import { createTerria } from "../../../test/terria";
import { MeasureReadout } from "../MeasureReadout";
import { MeasureToggle } from "../MeasureToggle";

// A click on the map, at a longitude and latitude, as the map reports it
const clickMap = (terria: Terria, longitude: number, latitude: number) => {
  const pickedFeatures = new PickedFeatures();
  pickedFeatures.pickPosition = Ellipsoid.WGS84.cartographicToCartesian(
    Cartographic.fromDegrees(longitude, latitude)
  );
  runInAction(() => {
    terria.mapInteractionModeStack[0].pickedFeatures = pickedFeatures;
  });
};

describe("Measure", () => {
  it("measures the distance along the points clicked on the map, until it's done", async () => {
    const { terria, screen } = await renderOnMap(
      <>
        <MeasureToggle />
        <MeasureReadout />
      </>
    );
    const measure = screen.getByRole("button", {
      name: "Measure distance between locations"
    });

    await userEvent.click(measure);
    await expect.element(measure).toHaveAttribute("aria-pressed", "true");
    await expect
      .element(screen.getByText("Click to add a point"))
      .toBeVisible();

    clickMap(terria, 144.424868, -37.951033);
    clickMap(terria, 143.926496, -37.652821);
    await expect.element(screen.getByText("54.97 km")).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await expect.element(measure).toHaveAttribute("aria-pressed", "false");
    expect(terria.mapInteractionModeStack).toHaveLength(0);
  });

  it("stops measuring when the toggle is removed", async () => {
    const { terria, screen } = await renderOnMap(<MeasureToggle />);

    await userEvent.click(
      screen.getByRole("button", { name: "Measure distance between locations" })
    );
    await screen.unmount();

    expect(terria.mapInteractionModeStack).toHaveLength(0);
  });

  it("has its base classes, and keeps ones it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <MeasureToggle className={className} />
        </ViewStateProvider>
      ),
      "tjs-measure-toggle"
    );
  });

  it("shows its readout with its base class, keeping one it's given", async () => {
    const { screen } = await renderOnMap(
      <>
        <MeasureToggle />
        <MeasureReadout className="map-own" />
      </>
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Measure distance between locations" })
    );

    const readout = screen.getByRole("status");
    await expect.element(readout).toBeVisible();
    const classes = [...readout.element().classList];
    expect(classes).toContain("tjs-measure-readout");
    expect(classes.at(-1)).toBe("map-own");
  });
});

import SplitDirection from "terriajs-cesium/Source/Scene/SplitDirection";
import { runInAction } from "mobx";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ConfigStrata } from "../../../Models/Config/TerriaConfig";
import { setViewerMode } from "../../../Models/ViewerMode";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../test/expectClassNames";
import { renderWithTerria } from "../../test/renderWithTerria";
import { renderOnMap } from "../../test/renderOnMap";
import { waitForMap } from "../../test/terria";
import { TerrainSettings } from "../TerrainSettings";

// 3D with terrain, on the real globe: Cesium's own smooth terrain stands in
// for Cesium ion's world terrain, which needs a token tests don't have
const renderWithTerrain = async (ui: ReactElement) => {
  const rendered = await renderOnMap(ui);
  runInAction(() => {
    rendered.terria.configParameters.update(ConfigStrata.definition, {
      useCesiumIonTerrain: false
    });
    setViewerMode("3d", rendered.terria.mainViewer);
  });
  await waitForMap(rendered.terria);
  return rendered;
};

describe("TerrainSettings", () => {
  it("shows terrain on one side of the map, or on both", async () => {
    const { terria, screen } = await renderWithTerrain(<TerrainSettings />);
    const sides = screen.getByRole("radiogroup", {
      name: "Show Terrain on the"
    });
    await expect
      .element(sides.getByRole("radio", { name: "Both" }))
      .toBeChecked();

    await userEvent.click(sides.getByRole("radio", { name: "Left" }));

    expect(terria.terrainSplitDirection).toBe(SplitDirection.LEFT);
    expect(terria.showSplitter).toBe(true);
    await expect
      .element(sides.getByRole("radio", { name: "Left" }))
      .toBeChecked();
  });

  it("is left out without terrain", async () => {
    const { screen } = await renderWithTerria(<TerrainSettings />);

    expect(screen.container.childElementCount).toBe(0);
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = await renderWithTerrain(<div />);
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <TerrainSettings className={className} />
        </ViewStateProvider>
      ),
      "tjs-terrain-settings"
    );
  });
});

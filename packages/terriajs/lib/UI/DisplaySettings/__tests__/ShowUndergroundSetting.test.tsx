import { runInAction } from "mobx";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ConfigStrata } from "../../../Models/Config/TerriaConfig";
import { setViewerMode } from "../../../Models/ViewerMode";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../test/expectClassNames";
import { renderOnMap } from "../../test/renderOnMap";
import { renderWithTerria } from "../../test/renderWithTerria";
import { waitForMap } from "../../test/terria";
import { ShowUndergroundSetting } from "../ShowUndergroundSetting";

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

describe("ShowUndergroundSetting", () => {
  it("shows what's underground when ticked, hidden at first", async () => {
    const { terria, screen } = await renderWithTerrain(
      <ShowUndergroundSetting />
    );
    const show = screen.getByRole("checkbox", {
      name: "Show underground features"
    });
    await expect.element(show).not.toBeChecked();
    await expect
      .element(show)
      .toHaveAccessibleDescription(
        "See features below the ground surface, like pipes or tunnels"
      );

    // The checkbox's label is what's clicked: its input is hidden, drawn over
    await userEvent.click(screen.getByText("Show underground features"));

    await expect.element(show).toBeChecked();
    expect(terria.depthTestAgainstTerrainEnabled).toBe(false);
  });

  it("is left out without terrain", async () => {
    const { screen } = await renderWithTerria(<ShowUndergroundSetting />);

    expect(screen.container.childElementCount).toBe(0);
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = await renderWithTerrain(<div />);
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <ShowUndergroundSetting className={className} />
        </ViewStateProvider>
      ),
      "tjs-show-underground-setting"
    );
  });
});

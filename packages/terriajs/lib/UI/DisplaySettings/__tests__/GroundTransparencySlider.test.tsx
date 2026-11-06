import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { setViewerMode } from "../../../Models/ViewerMode";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../test/expectClassNames";
import { renderWithTerria } from "../../test/renderWithTerria";
import { createTerria } from "../../test/terria";
import { GroundTransparencySlider } from "../GroundTransparencySlider";

describe("GroundTransparencySlider", () => {
  it("makes the ground see-through", async () => {
    const { terria, screen } = await renderWithTerria(
      <GroundTransparencySlider />,
      (terria) => setViewerMode("3dsmooth", terria.mainViewer)
    );
    const slider = screen.getByRole("slider", { name: "Ground Transparency" });
    await expect.element(slider).toHaveValue("0");

    await userEvent.type(slider, "{ArrowRight}");

    await expect.element(slider).toHaveValue("1");
    expect(terria.globeTranslucency).toBe(0.01);
  });

  it("is left out in 2D", async () => {
    const { screen } = await renderWithTerria(
      <GroundTransparencySlider />,
      (terria) => setViewerMode("2d", terria.mainViewer)
    );

    expect(screen.container.childElementCount).toBe(0);
  });

  it("has its base class, and keeps one it's given", async () => {
    const { terria, viewState } = createTerria();
    setViewerMode("3dsmooth", terria.mainViewer);
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <GroundTransparencySlider className={className} />
        </ViewStateProvider>
      ),
      "tjs-ground-transparency-slider"
    );
  });
});

import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import type Terria from "../../../Models/Terria";
import { setViewerMode } from "../../../Models/ViewerMode";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../test/expectClassNames";
import { renderWithTerria } from "../../test/renderWithTerria";
import { createTerria } from "../../test/terria";
import {
  setMapQuality,
  setUseNativeResolution
} from "../../../ViewModels/MapSettings";
import { ImageQualitySettings } from "../ImageQualitySettings";

const in3d = (terria: Terria) => setViewerMode("3dsmooth", terria.mainViewer);

describe("ImageQualitySettings", () => {
  it("uses the device's own resolution, if asked", async () => {
    const { terria, screen } = await renderWithTerria(
      <ImageQualitySettings />,
      (terria) => {
        in3d(terria);
        setUseNativeResolution(terria, false);
      }
    );
    const native = screen.getByRole("checkbox", {
      name: "Use native device resolution"
    });
    await expect.element(native).not.toBeChecked();

    // The checkbox's label is what's clicked: its input is hidden, drawn over
    await userEvent.click(screen.getByText("Use native device resolution"));

    await expect.element(native).toBeChecked();
    expect(terria.useNativeResolution).toBe(true);
  });

  it("sets the map's quality, in fine steps, with a tick at the default", async () => {
    const { terria, screen } = await renderWithTerria(
      <ImageQualitySettings />,
      (terria) => {
        in3d(terria);
        setMapQuality(terria, 2);
      }
    );
    const quality = screen.getByRole("slider", { name: "Map Quality" });
    await expect.element(quality).toHaveValue("2");
    expect(
      screen.container.querySelectorAll("[data-tds='slider-tick']")
    ).toHaveLength(1);

    (quality.element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");

    expect(terria.baseMaximumScreenSpaceError).toBeCloseTo(2.1);
  });

  it("says what each quality trades for performance", async () => {
    const { terria, screen } = await renderWithTerria(
      <ImageQualitySettings />,
      (terria) => {
        in3d(terria);
        setMapQuality(terria, 1);
      }
    );
    const quality = screen.getByRole("slider", { name: "Map Quality" });
    await expect
      .element(quality)
      .toHaveAccessibleDescription("Maximum quality, lower performance");

    setMapQuality(terria, 2);
    await expect
      .element(quality)
      .toHaveAccessibleDescription("Balanced performance & quality");

    setMapQuality(terria, 2.5);
    await expect
      .element(quality)
      .toHaveAccessibleDescription("Maximum performance, lower quality");
  });

  it("notes when quality is low enough to drop shadows and resolution", async () => {
    const note =
      "Also disables shadows and reduces resolution to improve performance.";
    const { terria, screen } = await renderWithTerria(
      <ImageQualitySettings />,
      (terria) => {
        in3d(terria);
        setMapQuality(terria, 2);
      }
    );
    await expect
      .element(screen.getByRole("slider", { name: "Map Quality" }))
      .toBeVisible();
    await expect.element(screen.getByText(note)).not.toBeInTheDocument();

    setMapQuality(terria, 3);

    await expect.element(screen.getByText(note)).toBeVisible();
  });

  it("is left out in 2D", async () => {
    const { screen } = await renderWithTerria(<ImageQualitySettings />);

    expect(screen.container.childElementCount).toBe(0);
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria("3d");
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <ImageQualitySettings className={className} />
        </ViewStateProvider>
      ),
      "tjs-image-quality-settings"
    );
  });
});

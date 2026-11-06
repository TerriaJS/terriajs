import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { renderOnMap } from "../../../test/renderOnMap";
import { CompareToggle } from "../CompareToggle";

describe("CompareToggle", () => {
  it("turns side-by-side comparison on and off", async () => {
    const { terria, screen } = await renderOnMap(<CompareToggle />);
    const compare = screen.getByRole("button", { name: "Compare" });

    await userEvent.click(compare);
    await expect.element(compare).toHaveAttribute("aria-pressed", "true");
    expect(terria.showSplitter).toBe(true);

    await userEvent.click(compare);
    await expect.element(compare).toHaveAttribute("aria-pressed", "false");
    expect(terria.showSplitter).toBe(false);
  });

  it("can't compare while the difference tool is open", async () => {
    const { viewState, screen } = await renderOnMap(<CompareToggle />);
    runInAction(() => {
      viewState.currentTool = {
        toolName: "Difference",
        getToolComponent: () => () => null
      };
    });

    await expect
      .element(screen.getByRole("button", { name: "Compare" }))
      .toBeDisabled();
  });

  it("is left out when the map's config hides it", async () => {
    const { terria, screen } = await renderOnMap(<CompareToggle />);
    runInAction(() => terria.elements.set("split-tool", { visible: false }));

    await expect
      .element(screen.getByRole("button", { name: "Compare" }))
      .not.toBeInTheDocument();
  });

  it("has its base class, and keeps one it's given", async () => {
    const { screen } = await renderOnMap(<CompareToggle className="map-own" />);

    await expect
      .element(screen.getByRole("button", { name: "Compare" }))
      .toHaveClass("tjs-compare-toggle", "map-own");
  });
});

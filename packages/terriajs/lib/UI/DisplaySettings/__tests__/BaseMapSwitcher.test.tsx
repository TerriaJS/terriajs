import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { addBaseMaps, type BaseMapSpec } from "../../test/baseMaps";
import { expectClassNames } from "../../test/expectClassNames";
import { renderWithTerria } from "../../test/renderWithTerria";
import { createTerria } from "../../test/terria";
import { BaseMapSwitcher } from "../BaseMapSwitcher";

const renderSwitcher = async (
  baseMaps: readonly BaseMapSpec[] = ["Streets", "Satellite", "Dark"]
) => {
  const rendered = await renderWithTerria(<BaseMapSwitcher />, (terria) =>
    addBaseMaps(terria, baseMaps)
  );
  const choices = rendered.screen.getByRole("radiogroup", {
    name: "Basemap"
  });
  return { ...rendered, choices };
};

describe("BaseMapSwitcher", () => {
  it("chooses the map's base map", async () => {
    const { terria, choices } = await renderSwitcher();

    await userEvent.click(choices.getByRole("radio", { name: "Satellite" }));

    await expect
      .poll(() => terria.mainViewer.baseMap?.uniqueId)
      .toBe("base-map-Satellite");
    await expect
      .element(choices.getByRole("radio", { name: "Satellite" }))
      .toBeChecked();
  });

  it("chooses a base map from the keyboard, its choices one stop of the tab order", async () => {
    const { terria, choices } = await renderSwitcher();
    const streets = choices.getByRole("radio", { name: "Streets" });
    await expect.element(streets).toBeVisible();

    (streets.element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect
      .element(choices.getByRole("radio", { name: "Satellite" }))
      .toHaveFocus();
    await userEvent.keyboard(" ");

    await expect
      .poll(() => terria.mainViewer.baseMap?.uniqueId)
      .toBe("base-map-Satellite");
  });

  it("names each base map in its tooltip", async () => {
    const { screen, choices } = await renderSwitcher();

    // Hover only opens tooltips once the last interaction was a pointer
    await userEvent.click(document.body);
    await userEvent.hover(choices.getByRole("radio", { name: "Satellite" }));

    await expect
      .element(screen.getByRole("tooltip"))
      .toHaveTextContent("Satellite");
  });

  it("notes when the chosen base map can only be seen in 2D", async () => {
    const { screen, choices } = await renderSwitcher([
      { name: "Flat only", preferredViewerMode: "2d" }
    ]);

    await userEvent.click(choices.getByRole("radio", { name: "Flat only" }));

    await expect
      .element(screen.getByText(/can only be viewed in 2D/))
      .toBeVisible();
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <BaseMapSwitcher className={className} />
        </ViewStateProvider>
      ),
      "tjs-base-map-switcher"
    );
  });
});

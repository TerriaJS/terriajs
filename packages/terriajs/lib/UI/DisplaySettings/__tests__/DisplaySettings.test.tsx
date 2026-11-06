import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { addBaseMaps } from "../../test/baseMaps";
import { expectClassNames } from "../../test/expectClassNames";
import { renderOnMap } from "../../test/renderOnMap";
import { createTerria } from "../../test/terria";
import { DisplaySettingsButton } from "../DisplaySettingsButton";
import { DisplaySettingsPanel } from "../DisplaySettingsPanel";

const openSettings = async () => {
  const rendered = await renderOnMap(<DisplaySettingsButton />);
  await userEvent.click(
    rendered.screen.getByRole("button", { name: "Display settings" })
  );
  const dialog = rendered.screen.getByRole("dialog", {
    name: "Display settings"
  });
  await expect.element(dialog).toBeVisible();
  return { ...rendered, dialog };
};

// Each setting's own tests are beside it: these are the popover and the panel
describe("Display settings", () => {
  it("opens in a popover from its button, and closes again", async () => {
    const { viewState, screen, dialog } = await openSettings();
    expect(viewState.settingsPanelIsVisible).toBe(true);

    await userEvent.keyboard("{Escape}");

    await expect.element(dialog).not.toBeInTheDocument();
    expect(viewState.settingsPanelIsVisible).toBe(false);
    await expect
      .element(screen.getByRole("button", { name: "Display settings" }))
      .toBeVisible();
  });

  it("opens when anything else opens the settings panel", async () => {
    const { viewState, screen } = await renderOnMap(<DisplaySettingsButton />);

    viewState.openSettingsPanel();

    await expect
      .element(screen.getByRole("dialog", { name: "Display settings" }))
      .toBeVisible();
  });

  it("places the view mode, base map and timeline settings in the panel", async () => {
    const { terria, dialog } = await openSettings();
    addBaseMaps(terria, ["Streets"]);

    await expect
      .element(dialog.getByRole("radiogroup", { name: "Map View" }))
      .toBeVisible();
    await expect
      .element(dialog.getByRole("radiogroup", { name: "Basemap" }))
      .toBeVisible();
    await expect
      .element(dialog.getByRole("checkbox", { name: "Always show" }))
      .toBeInTheDocument();
  });

  it("lays the base maps out four to a row, however long their names", async () => {
    const { terria, dialog } = await openSettings();
    addBaseMaps(terria, [
      "Natural Earth",
      "OpenStreetMap",
      "Positron (Light)",
      "Dark Matter",
      "Bing Maps Aerial"
    ]);
    const baseMaps = dialog.getByRole("radiogroup", { name: "Basemap" });
    await expect
      .element(baseMaps.getByRole("radio", { name: "Bing Maps Aerial" }))
      .toBeVisible();

    const boxes = baseMaps
      .getByRole("radio")
      .elements()
      .map((choice) => choice.getBoundingClientRect());
    const group = baseMaps.element().getBoundingClientRect();
    // The first row's four side by side, none past the next or the group
    for (const [box, next] of boxes
      .slice(0, 4)
      .map((box, i) => [box, boxes[i + 1]])) {
      // Sub-pixel layout puts the last edge a hair past the group's
      expect(box.right).toBeLessThanOrEqual(group.right + 0.5);
      if (next.top === box.top)
        expect(box.right).toBeLessThanOrEqual(next.left + 0.5);
    }
    expect(boxes[3].top).toBe(boxes[0].top);
    expect(boxes[4].top).toBeGreaterThan(boxes[0].bottom);
  });

  it("leaves the base maps on Tab without flashing another's tooltip", async () => {
    const { terria, dialog } = await openSettings();
    addBaseMaps(terria, ["Streets", "Satellite", "Dark"]);
    const streets = dialog.getByRole("radio", { name: "Streets" });
    await expect.element(streets).toBeVisible();
    const opened: string[] = [];
    const observer = new MutationObserver(() => {
      const tooltip = document.querySelector('[role="tooltip"]');
      if (tooltip?.textContent) opened.push(tooltip.textContent);
    });

    (streets.element() as HTMLElement).focus();
    observer.observe(document.body, { childList: true, subtree: true });
    await userEvent.keyboard("{Tab}");
    await new Promise((resolve) => requestAnimationFrame(resolve));
    observer.disconnect();

    expect(opened).toEqual([]);
  });

  it("has the panel's base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <DisplaySettingsPanel className={className} />
        </ViewStateProvider>
      ),
      "tjs-display-settings-panel"
    );
  });
});

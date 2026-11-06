import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../test/expectClassNames";
import { createTerria } from "../../test/terria";
import { DisplaySettingsButton } from "../DisplaySettingsButton";

describe("DisplaySettingsButton", () => {
  it("goes in an app's own bar, and is left out when the map's config hides it", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <ViewStateProvider viewState={viewState}>
        <header>
          <DisplaySettingsButton />
        </header>
      </ViewStateProvider>
    );
    await expect
      .element(screen.getByRole("button", { name: "Display settings" }))
      .toBeVisible();

    runInAction(() => {
      terria.elements.set("menu-bar-settings", { visible: false });
    });
    await expect
      .element(screen.getByRole("button", { name: "Display settings" }))
      .not.toBeInTheDocument();
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <DisplaySettingsButton className={className} />
        </ViewStateProvider>
      ),
      "tjs-display-settings-button"
    );
  });
});

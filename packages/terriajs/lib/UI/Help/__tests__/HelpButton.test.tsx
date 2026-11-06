import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../test/expectClassNames";
import { createTerria } from "../../test/terria";
import { HelpButton } from "../HelpButton";

describe("HelpButton", () => {
  it("goes in an app's own bar, and is left out when the map's config hides it", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <ViewStateProvider viewState={viewState}>
        <header>
          <HelpButton />
        </header>
      </ViewStateProvider>
    );

    await expect
      .element(screen.getByRole("button", { name: "Help" }))
      .toBeVisible();

    runInAction(() => {
      terria.elements.set("menu-bar-help", { visible: false });
    });
    await expect
      .element(screen.getByRole("button", { name: "Help" }))
      .not.toBeInTheDocument();
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <HelpButton className={className} />
        </ViewStateProvider>
      ),
      "tjs-help-button"
    );
  });
});

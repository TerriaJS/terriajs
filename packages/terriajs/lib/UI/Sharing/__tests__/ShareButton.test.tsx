import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../test/expectClassNames";
import { createTerria } from "../../test/terria";
import { ShareButton } from "../ShareButton";

describe("ShareButton", () => {
  it("goes in an app's own bar, and is left out when the map's config hides it", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <ViewStateProvider viewState={viewState}>
        <header>
          <ShareButton />
        </header>
      </ViewStateProvider>
    );
    await expect
      .element(screen.getByRole("button", { name: "Share / Print" }))
      .toBeVisible();

    runInAction(() => {
      terria.elements.set("menu-bar-share", { visible: false });
    });
    await expect
      .element(screen.getByRole("button", { name: "Share / Print" }))
      .not.toBeInTheDocument();
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <ShareButton className={className} />
        </ViewStateProvider>
      ),
      "tjs-share-button"
    );
  });
});

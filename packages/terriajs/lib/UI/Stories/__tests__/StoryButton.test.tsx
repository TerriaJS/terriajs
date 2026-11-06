import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { ConfigStrata } from "../../../Models/Config/TerriaConfig";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../test/expectClassNames";
import { createTerria } from "../../test/terria";
import { StoryButton } from "../StoryButton";

describe("StoryButton", () => {
  it("is left out when the map's config turns stories off", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <ViewStateProvider viewState={viewState}>
        <StoryButton />
      </ViewStateProvider>
    );
    await expect
      .element(screen.getByRole("button", { name: "Story" }))
      .toBeVisible();

    runInAction(() => {
      terria.configParameters.update(ConfigStrata.definition, {
        storyEnabled: false
      });
    });

    await expect
      .element(screen.getByRole("button", { name: "Story" }))
      .not.toBeInTheDocument();
  });

  it("goes in an app's own bar, and is left out when the map's config hides it", async () => {
    const { terria, viewState } = createTerria();
    const screen = await render(
      <ViewStateProvider viewState={viewState}>
        <header>
          <StoryButton />
        </header>
      </ViewStateProvider>
    );
    await expect
      .element(screen.getByRole("button", { name: "Story" }))
      .toBeVisible();

    runInAction(() => {
      terria.elements.set("menu-bar-story", { visible: false });
    });
    await expect
      .element(screen.getByRole("button", { name: "Story" }))
      .not.toBeInTheDocument();
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <StoryButton className={className} />
        </ViewStateProvider>
      ),
      "tjs-story-button"
    );
  });
});

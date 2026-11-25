import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { createTerria } from "../../test/terria";
import { SceneList } from "../SceneList";

describe("SceneList", () => {
  it("is the story's whole scenes section on its own, for a story editor of an app's own", async () => {
    const { terria, viewState } = createTerria();
    runInAction(() => {
      terria.stories = ["Harbour", "Bridge"].map((title) => ({
        id: title,
        title,
        text: `<p>${title}</p>`,
        shareData: { version: "8.0.0", initSources: [] }
      }));
    });
    const screen = await render(
      <ViewStateProvider viewState={viewState}>
        <SceneList />
      </ViewStateProvider>
    );

    await expect
      .element(screen.getByRole("heading", { name: "Scenes (2)" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("grid", { name: "Scenes (2)" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Remove all scenes" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Capture Scene" }))
      .toBeVisible();
  });
});

import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type Terria from "../../../Models/Terria";
import type ViewState from "../../../ReactViewModels/ViewState";
import { ViewStateProvider } from "../../../ReactViewModels/ViewStateContext";
import { createTerria } from "../../test/terria";
import { StoryPanel } from "../StoryPanel";

// A map's scenes, as a share link with stories gives them
const addScenes = (terria: Terria, titles: readonly string[]): void => {
  runInAction(() => {
    terria.stories = titles.map((title) => ({
      id: title,
      title,
      text: `<p>${title}</p>`,
      shareData: { version: "8.0.0", initSources: [] }
    }));
  });
};

const openEditor = (viewState: ViewState): void => {
  runInAction(() => {
    viewState.storyBuilderShown = true;
  });
};

const renderPanel = async (className?: string) => {
  const { terria, viewState } = createTerria();
  const screen = await render(
    <ViewStateProvider viewState={viewState}>
      <StoryPanel className={className} />
    </ViewStateProvider>
  );
  const panel = () =>
    screen.getByRole("complementary", { name: "Story editor" });
  return { terria, viewState, screen, panel };
};

// Presses at a point in the element, 4px in from its top left, and drags it
// along by the distance, a step each frame
const drag = async (element: Element, distance: number): Promise<void> => {
  const { left, top } = element.getBoundingClientRect();
  const at = (x: number): PointerEventInit => ({
    bubbles: true,
    pointerId: 1,
    button: 0,
    clientX: left + 4 + x,
    clientY: top + 4
  });

  element.dispatchEvent(new PointerEvent("pointerdown", at(0)));
  for (let step = 1; step <= 10; step++) {
    await new Promise((resolve) => setTimeout(resolve, 16));
    element.dispatchEvent(
      new PointerEvent("pointermove", at((distance * step) / 10))
    );
  }
  element.dispatchEvent(new PointerEvent("pointerup", at(distance)));
};

describe("StoryPanel", () => {
  it("is shown only while the story editor is open", async () => {
    const { viewState, panel } = await renderPanel();
    expect(panel().query()).toBeNull();

    openEditor(viewState);

    await expect.element(panel()).toBeVisible();
  });

  it("says what it's for, and how many scenes the story has", async () => {
    const { terria, viewState, panel } = await renderPanel();
    addScenes(terria, ["Sydney", "Parramatta", "Penrith"]);

    openEditor(viewState);

    await expect
      .element(panel().getByRole("heading", { name: "Story editor" }))
      .toBeVisible();
    await expect
      .element(
        panel().getByText(
          "Create and share interactive stories directly from your map."
        )
      )
      .toBeVisible();
    await expect
      .element(panel().getByRole("heading", { name: "Scenes (3)" }))
      .toBeVisible();
    await expect
      .element(panel().getByRole("button", { name: "Capture Scene" }))
      .toBeVisible();
  });

  it("has its buttons disabled until they're wired up", async () => {
    const { terria, viewState, panel } = await renderPanel();
    addScenes(terria, ["Sydney"]);
    openEditor(viewState);

    for (const name of [
      "Play",
      "Share",
      "Remove all scenes",
      "Capture Scene"
    ]) {
      await expect
        .element(panel().getByRole("button", { name }))
        .toBeDisabled();
    }
  });

  it("closes from its close button", async () => {
    const { viewState, panel } = await renderPanel();
    openEditor(viewState);

    await panel()
      .getByRole("button", { name: "Close the story editor" })
      .click();

    await expect.element(panel()).not.toBeInTheDocument();
    expect(viewState.storyBuilderShown).toBe(false);
  });

  it("closes on Escape from inside it", async () => {
    const { viewState, panel } = await renderPanel();
    openEditor(viewState);
    await expect
      .poll(() => panel().element().contains(document.activeElement))
      .toBe(true);

    await userEvent.keyboard("{Escape}");

    await expect.element(panel()).not.toBeInTheDocument();
    expect(viewState.storyBuilderShown).toBe(false);
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState, panel } = await renderPanel("map-own");
    openEditor(viewState);

    await expect.element(panel()).toBeVisible();
    expect([...panel().element().classList]).toEqual(
      expect.arrayContaining(["tjs-story-panel", "map-own"])
    );
  });

  describe("dragged towards the map's edge", () => {
    it("closes past a third of its width, from its edge facing the map", async () => {
      const { viewState, panel } = await renderPanel();
      openEditor(viewState);
      await expect.element(panel()).toBeVisible();

      await drag(panel().element(), 200);

      await expect.element(panel()).not.toBeInTheDocument();
      expect(viewState.storyBuilderShown).toBe(false);
    });

    it("springs back when let go short of that", async () => {
      const { viewState, panel } = await renderPanel();
      openEditor(viewState);
      await expect.element(panel()).toBeVisible();
      await expect.poll(() => document.getAnimations().length).toBe(0);
      const { left } = panel().element().getBoundingClientRect();

      await drag(panel().element(), 60);

      await expect.poll(() => document.getAnimations().length).toBe(0);
      expect(panel().element().getBoundingClientRect().left).toBe(left);
      expect(viewState.storyBuilderShown).toBe(true);
    });

    it("isn't dragged from what's inside it", async () => {
      const { viewState, panel } = await renderPanel();
      openEditor(viewState);
      await expect.element(panel()).toBeVisible();

      await drag(
        panel()
          .getByText(
            "Create and share interactive stories directly from your map."
          )
          .element(),
        200
      );

      expect(viewState.storyBuilderShown).toBe(true);
      await expect.element(panel()).toBeVisible();
    });
  });

  describe("its scenes", () => {
    it("lists them in the story's order, with their text", async () => {
      const { terria, viewState, panel } = await renderPanel();
      addScenes(terria, ["Sydney", "Parramatta"]);

      openEditor(viewState);

      const scenes = panel().getByRole("grid", { name: "Scenes (2)" });
      await expect.element(scenes).toBeVisible();
      const rows = scenes.getByRole("row").all();
      expect(rows.map((row) => row.element().textContent)).toEqual([
        expect.stringMatching(/^Sydney.*Sydney/),
        expect.stringMatching(/^Parramatta.*Parramatta/)
      ]);
    });

    it("shows a scene's text without its markup", async () => {
      const { terria, viewState, panel } = await renderPanel();
      addScenes(terria, ["Sydney"]);
      runInAction(() => {
        terria.stories[0].text = "<h2>Harbour</h2><p>The <b>bridge</b>.</p>";
      });

      openEditor(viewState);

      await expect
        .element(panel().getByText("Harbour The bridge."))
        .toBeVisible();
    });

    it("gives a scene with no words in its text no glance at it", async () => {
      const { terria, viewState, panel } = await renderPanel();
      addScenes(terria, ["Sydney"]);
      runInAction(() => {
        terria.stories[0].text = "<p> </p>\n<p></p>";
      });

      openEditor(viewState);

      const scene = panel().getByRole("row");
      await expect.element(scene).toBeVisible();
      expect(scene.element().querySelector("p")).toBeNull();
    });

    it("reorders them by dragging, from the keyboard too", async () => {
      const { terria, viewState, panel } = await renderPanel();
      addScenes(terria, ["Sydney", "Parramatta"]);
      openEditor(viewState);
      const titles = () => terria.stories.map((scene) => scene.title);
      const handle = panel().getByRole("button", { name: /Drag Sydney/ });
      await expect.element(handle).toBeVisible();

      // Enter on its handle picks it up; one down is past Parramatta
      handle.element().focus();
      await userEvent.keyboard("{Enter}");
      await expect
        .poll(() =>
          document.activeElement?.getAttribute("aria-roledescription")
        )
        .toBe("drop indicator");
      await userEvent.keyboard("{ArrowDown}");
      await userEvent.keyboard("{Enter}");

      await expect.poll(titles).toEqual(["Parramatta", "Sydney"]);
    });

    it("lists none while there are none", async () => {
      const { viewState, panel } = await renderPanel();

      openEditor(viewState);

      await expect.element(panel()).toBeVisible();
      expect(panel().getByRole("grid").query()).toBeNull();
    });
  });
});

import { runInAction } from "mobx";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import type Terria from "../../../../Models/Terria";
import { ViewStateProvider } from "../../../../ReactViewModels/ViewStateContext";
import { createTerria } from "../../../test/terria";
import { expectClassNames } from "../../../test/expectClassNames";
import { MenuBar } from "../MenuBar";

const renderMenuBar = async (
  configure: (terria: Terria) => void = () => {},
  items?: ReactNode
) => {
  const { terria, viewState } = createTerria();
  runInAction(() => configure(terria));
  const screen = await render(
    <ViewStateProvider viewState={viewState}>
      <MenuBar>{items}</MenuBar>
    </ViewStateProvider>
  );
  return { terria, screen };
};

const buttonNames = (
  screen: Awaited<ReturnType<typeof renderMenuBar>>["screen"]
) =>
  screen
    .getByRole("button")
    .elements()
    .map((button) => button.textContent);

describe("MenuBar", () => {
  it("has display settings, help, story, share and print, and the theme", async () => {
    const { screen } = await renderMenuBar();

    await expect
      .element(screen.getByRole("button", { name: "Display settings" }))
      .toBeVisible();
    expect(buttonNames(screen)).toEqual([
      "Display settings",
      "Help",
      "Story",
      "Share / Print",
      "Dark"
    ]);
  });

  it("keeps what the map's config lists without hiding it", async () => {
    const { screen } = await renderMenuBar((terria) => {
      terria.elements.set("menu-bar-help", {});
    });

    await expect
      .element(screen.getByRole("button", { name: "Help" }))
      .toBeVisible();
  });

  it("shows the app's own items after its own", async () => {
    const { screen } = await renderMenuBar(
      undefined,
      <a href="#about">About</a>
    );

    await expect
      .element(screen.getByRole("link", { name: "About" }))
      .toBeVisible();
  });

  it("is left out whole when the map's config hides the menu bar", async () => {
    const { screen } = await renderMenuBar((terria) => {
      terria.elements.set("menu-bar", { visible: false });
    });

    expect(screen.container.querySelector(".tjs-menu-bar")).toBeNull();
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <MenuBar className={className} />
        </ViewStateProvider>
      ),
      "tjs-menu-bar"
    );
  });
});

import { isMac } from "@react-aria/utils";
import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ConfigStrata } from "../../../../Models/Config/TerriaConfig";
import { ViewStateProvider } from "../../../../ReactViewModels/ViewStateContext";
import { expectClassNames } from "../../../test/expectClassNames";
import { renderWithTerria } from "../../../test/renderWithTerria";
import { createTerria } from "../../../test/terria";
import { ExploreDataButton } from "../ExploreDataButton";
import { UploadDataButton } from "../UploadDataButton";

describe("Explore data and upload data", () => {
  it("opens the data catalogue", async () => {
    const { viewState, screen } = await renderWithTerria(<ExploreDataButton />);

    await userEvent.click(screen.getByRole("button", { name: "Explore data" }));

    expect(viewState.explorerPanelIsVisible).toBe(true);
    expect(viewState.activeTabCategory).toBe("data-catalog");
  });

  it("opens the data catalogue on ⌘K, or Ctrl+K off a Mac, from anywhere", async () => {
    const { viewState, screen } = await renderWithTerria(
      <>
        <button>Elsewhere</button>
        <ExploreDataButton />
      </>
    );
    const modifier = isMac() ? "Meta" : "Control";
    await expect
      .element(screen.getByRole("button", { name: "Explore data" }))
      .toHaveAttribute("aria-keyshortcuts", `${modifier}+K`);
    (screen.getByText("Elsewhere").element() as HTMLElement).focus();

    await userEvent.keyboard(`{${modifier}>}k{/${modifier}}`);

    expect(viewState.explorerPanelIsVisible).toBe(true);
    expect(viewState.activeTabCategory).toBe("data-catalog");
  });

  it("leaves ⌘K, or Ctrl+K off a Mac, to a field being typed in", async () => {
    const { viewState, screen } = await renderWithTerria(
      <>
        <textarea aria-label="Notes" />
        <ExploreDataButton />
      </>
    );
    const modifier = isMac() ? "Meta" : "Control";
    (
      screen.getByRole("textbox", { name: "Notes" }).element() as HTMLElement
    ).focus();

    await userEvent.keyboard(`{${modifier}>}k{/${modifier}}`);

    expect(viewState.explorerPanelIsVisible).toBe(false);
  });

  it("opens the user's own data", async () => {
    const { viewState, screen } = await renderWithTerria(<UploadDataButton />);

    await userEvent.click(screen.getByRole("button", { name: "Upload data" }));

    expect(viewState.explorerPanelIsVisible).toBe(true);
    expect(viewState.activeTabCategory).toBe("my-data");
  });

  it("are left out when the map's config hides them", async () => {
    const { screen } = await renderWithTerria(
      <>
        <ExploreDataButton />
        <UploadDataButton />
      </>,
      (terria) =>
        runInAction(() => {
          terria.elements.set("side-panel-add-data", { visible: false });
          terria.elements.set("side-panel-upload-data", { visible: false });
        })
    );

    expect(screen.container.querySelector("button")).toBeNull();
  });

  it("leaves out uploading when the map's config turns user data off", async () => {
    const { screen } = await renderWithTerria(<UploadDataButton />, (terria) =>
      runInAction(() =>
        terria.configParameters.update(ConfigStrata.definition, {
          disableUserAddedData: true
        })
      )
    );

    expect(screen.container.querySelector("button")).toBeNull();
  });

  it("explore data has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <ExploreDataButton className={className} />
        </ViewStateProvider>
      ),
      "tjs-explore-data-button"
    );
  });

  it("upload data has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <UploadDataButton className={className} />
        </ViewStateProvider>
      ),
      "tjs-upload-data-button"
    );
  });
});

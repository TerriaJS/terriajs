import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ConfigStrata } from "../../../Models/Config/TerriaConfig";
import { addCatalog } from "../../test/catalog";
import { renderWithTerria } from "../../test/renderWithTerria";
import { ExplorerWindow } from "../ExplorerWindow";

describe("ExplorerWindow", () => {
  it("is closed until the data catalogue is opened", async () => {
    const { screen } = await renderWithTerria(<ExplorerWindow />);

    expect(screen.getByRole("dialog").query()).toBeNull();
  });

  it("opens on the data, with the catalogue beside a preview", async () => {
    const { viewState, screen } = await renderWithTerria(<ExplorerWindow />);

    runInAction(() => viewState.openAddData());

    // Named by its title, which it shows
    const dialog = screen.getByRole("dialog", { name: "Data Catalogue" });
    await expect
      .element(dialog.getByRole("heading", { name: "Data Catalogue" }))
      .toBeVisible();
    await expect
      .element(dialog.getByRole("tab", { name: "Data", exact: true }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(dialog.getByRole("region", { name: "Browse data catalogue" }))
      .toBeVisible();
    await expect
      .element(dialog.getByRole("region", { name: "Preview" }))
      .toHaveTextContent("Select a dataset to see its details");
  });

  it("lists the catalogue in its catalogue section", async () => {
    const { viewState, screen } = await renderWithTerria(
      <ExplorerWindow />,
      (terria) => addCatalog(terria, [{ name: "Roads" }])
    );

    runInAction(() => viewState.openAddData());

    await expect
      .element(
        screen
          .getByRole("region", { name: "Browse data catalogue" })
          .getByRole("row", { name: "Roads" })
      )
      .toBeVisible();
  });

  it("moves between the catalogue and the preview on F6, and back on Shift+F6", async () => {
    const { viewState, screen } = await renderWithTerria(
      <ExplorerWindow />,
      (terria) => addCatalog(terria, [{ name: "Roads" }])
    );
    runInAction(() => viewState.openAddData());
    const roads = screen.getByRole("row", { name: "Roads" });
    await userEvent.click(roads);
    const preview = screen.getByRole("region", { name: "Preview" });

    await userEvent.keyboard("{F6}");
    await expect.element(preview).toHaveFocus();

    await userEvent.keyboard("{F6}");
    await expect.element(roads).toHaveFocus();

    await userEvent.keyboard("{Shift>}{F6}{/Shift}");
    await expect.element(preview).toHaveFocus();
  });

  it("still closes on Escape from the preview", async () => {
    const { viewState, screen } = await renderWithTerria(
      <ExplorerWindow />,
      (terria) => addCatalog(terria, [{ name: "Roads" }])
    );
    runInAction(() => viewState.openAddData());
    await userEvent.click(screen.getByRole("row", { name: "Roads" }));
    await userEvent.keyboard("{F6}");

    await userEvent.keyboard("{Escape}");

    await expect.poll(() => viewState.explorerPanelIsVisible).toBe(false);
  });

  it("opens on the user's own data", async () => {
    const { viewState, screen } = await renderWithTerria(<ExplorerWindow />);

    runInAction(() => viewState.openUserData());

    await expect
      .element(screen.getByRole("tab", { name: "My Data" }))
      .toHaveAttribute("aria-selected", "true");
  });

  it("moves between its sections", async () => {
    const { viewState, screen } = await renderWithTerria(<ExplorerWindow />);
    runInAction(() => viewState.openAddData());

    await userEvent.click(screen.getByRole("tab", { name: "My Data" }));

    expect(viewState.activeTabCategory).toBe("my-data");
  });

  it("closes from its close button", async () => {
    const { viewState, screen } = await renderWithTerria(<ExplorerWindow />);
    runInAction(() => viewState.openAddData());

    await userEvent.click(
      screen.getByRole("button", { name: "Close data panel" })
    );

    expect(viewState.explorerPanelIsVisible).toBe(false);
    await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes on Escape", async () => {
    const { viewState, screen } = await renderWithTerria(<ExplorerWindow />);
    runInAction(() => viewState.openAddData());
    await expect.element(screen.getByRole("dialog")).toBeVisible();

    await userEvent.keyboard("{Escape}");

    expect(viewState.explorerPanelIsVisible).toBe(false);
  });

  it("closes on Escape from the catalogue's chosen row", async () => {
    const { viewState, screen } = await renderWithTerria(
      <ExplorerWindow />,
      (terria) => addCatalog(terria, [{ name: "Roads" }])
    );
    runInAction(() => viewState.openAddData());
    const roads = screen.getByRole("row", { name: "Roads" });
    await roads.click();
    await expect.element(roads).toHaveFocus();

    await userEvent.keyboard("{Escape}");

    await expect.poll(() => viewState.explorerPanelIsVisible).toBe(false);
  });

  it("leaves out the user's own data when the map's config turns it off", async () => {
    const { viewState, screen } = await renderWithTerria(
      <ExplorerWindow />,
      (terria) =>
        runInAction(() =>
          terria.configParameters.update(ConfigStrata.definition, {
            disableUserAddedData: true
          })
        )
    );

    runInAction(() => viewState.openAddData());

    await expect
      .element(screen.getByRole("tab", { name: "Data", exact: true }))
      .toBeVisible();
    expect(screen.getByRole("tab", { name: "My Data" }).query()).toBeNull();
  });
});

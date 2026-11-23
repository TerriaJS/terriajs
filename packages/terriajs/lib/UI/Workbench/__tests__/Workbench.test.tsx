import { runInAction } from "mobx";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import CommonStrata from "../../../Models/Definition/CommonStrata";
import { addDatasets } from "../../test/datasets";
import { renderWithTerria } from "../../test/renderWithTerria";
import { Workbench } from "../Workbench";

describe("Workbench", () => {
  it("lists the map's datasets, saying how many there are", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    await addDatasets(terria, ["Streets", "Suburbs"]);

    await expect
      .element(screen.getByRole("heading", { name: "Datasets (2)" }))
      .toBeVisible();
    const datasets = screen.getByRole("grid", { name: "Datasets (2)" });
    expect(
      datasets
        .getByRole("switch")
        .elements()
        .map((dataset) => dataset.closest("label")?.textContent)
      // The workbench's order, the latest added first
    ).toEqual(["Suburbs", "Streets"]);
  });

  it("follows the datasets as they're added and removed", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    const [streets] = await addDatasets(terria, ["Streets", "Suburbs"]);
    await expect
      .element(screen.getByRole("heading", { name: "Datasets (2)" }))
      .toBeVisible();

    terria.workbench.remove(streets);

    await expect
      .element(screen.getByRole("heading", { name: "Datasets (1)" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("switch", { name: "Streets" }))
      .not.toBeInTheDocument();
  });

  it("is left out while there are no datasets", async () => {
    const { screen } = await renderWithTerria(<Workbench />);

    await expect
      .element(screen.getByRole("heading", { name: /Datasets/ }))
      .not.toBeInTheDocument();
  });

  it("shows a dataset on the map, or hides it, with its switch", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    const [streets] = await addDatasets(terria, ["Streets"]);
    const show = screen.getByRole("switch", { name: "Streets" });
    await expect.element(show).toBeChecked();

    // The switch's label is what's clicked: its input is hidden, drawn over
    await userEvent.click(screen.getByText("Streets"));
    await expect.element(show).not.toBeChecked();
    expect(streets.show).toBe(false);

    await userEvent.click(screen.getByText("Streets"));
    await expect.element(show).toBeChecked();
    expect(streets.show).toBe(true);
  });

  it("turns a dataset's switch when it's shown or hidden elsewhere", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    const [streets] = await addDatasets(terria, ["Streets"]);

    runInAction(() => streets.setTrait(CommonStrata.user, "show", false));

    await expect
      .element(screen.getByRole("switch", { name: "Streets" }))
      .not.toBeChecked();
  });

  it("reorders the datasets by dragging, from the keyboard too", async () => {
    const { terria, screen } = await renderWithTerria(<Workbench />);
    await addDatasets(terria, ["Streets", "Suburbs"]);
    const names = () => terria.workbench.items.map((item) => item.uniqueId);
    expect(names()).toEqual(["dataset-Suburbs", "dataset-Streets"]);

    // Enter on its handle picks it up; one down is past Streets
    screen
      .getByRole("button", { name: /Drag Suburbs/ })
      .element()
      .focus();
    await userEvent.keyboard("{Enter}");
    await expect
      .poll(() => document.activeElement?.getAttribute("aria-roledescription"))
      .toBe("drop indicator");
    // One key at a time, as a person presses them: the dragged card moves
    // to its new place before it's dropped there
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");

    await expect.poll(names).toEqual(["dataset-Streets", "dataset-Suburbs"]);
  });
});

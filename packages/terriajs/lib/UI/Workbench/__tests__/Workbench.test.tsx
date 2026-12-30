import { runInAction } from "mobx";
import CesiumMath from "terriajs-cesium/Source/Core/Math";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import TerriaError from "../../../Core/TerriaError";
import CommonStrata from "../../../Models/Definition/CommonStrata";
import { addDatasets } from "../../test/datasets";
import { renderOnMap } from "../../test/renderOnMap";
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

  describe("a dataset's card", () => {
    it("opens and closes with its chevron, to the dataset's actions", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);
      const details = screen.getByRole("button", {
        name: "Details for Streets"
      });
      const zoom = screen.getByRole("button", { name: "Zoom to" });
      // Open at first, as the dataset says
      await expect.element(details).toHaveAttribute("aria-expanded", "true");
      await expect.element(zoom).toBeVisible();

      await userEvent.click(details);

      await expect.element(details).toHaveAttribute("aria-expanded", "false");
      await expect.element(zoom).not.toBeInTheDocument();
      expect(streets.isOpenInWorkbench).toBe(false);

      await userEvent.click(details);
      await expect.element(zoom).toBeVisible();
      expect(streets.isOpenInWorkbench).toBe(true);
    });

    it("has no empty headings, its chevron a button of its own", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      await addDatasets(terria, ["Streets"]);
      await expect
        .element(screen.getByRole("button", { name: "Details for Streets" }))
        .toBeVisible();

      const headings = screen.container.querySelectorAll(
        "h1, h2, h3, h4, h5, h6, [role='heading']"
      );
      expect(
        [...headings].filter((heading) => !heading.textContent?.trim())
      ).toEqual([]);
    });

    it("closes when every dataset is collapsed", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      await addDatasets(terria, ["Streets"]);

      await userEvent.click(
        screen.getByRole("button", { name: "Collapse All" })
      );

      await expect
        .element(screen.getByRole("button", { name: "Details for Streets" }))
        .toHaveAttribute("aria-expanded", "false");
    });

    it("removes the dataset from the map, from its menu", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      await addDatasets(terria, ["Streets", "Suburbs"]);
      const streetsCard = screen
        .getByRole("row")
        .filter({ hasText: "Streets" });

      await userEvent.click(
        streetsCard.getByRole("button", { name: "Show more actions" })
      );
      await userEvent.click(screen.getByRole("menuitem", { name: "Remove" }));

      expect(terria.workbench.items.map((item) => item.uniqueId)).toEqual([
        "dataset-Suburbs"
      ]);
    });

    it("leaves out its menu when the map's config hides it", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      await addDatasets(terria, ["Streets"]);
      await expect
        .element(screen.getByRole("button", { name: "Show more actions" }))
        .toBeVisible();

      runInAction(() =>
        terria.elements.set("workbench-item-menu", { visible: false })
      );

      await expect
        .element(screen.getByRole("button", { name: "Show more actions" }))
        .not.toBeInTheDocument();
      // Zooming to it and reading about it stay
      await expect
        .element(screen.getByRole("button", { name: "Zoom to" }))
        .toBeVisible();
    });

    it("changes the dataset's opacity with its slider, showing it as a percentage", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);
      runInAction(() => streets.setTrait(CommonStrata.user, "opacity", 0.68));
      const opacity = screen.getByRole("slider", { name: "Opacity" });
      await expect.element(opacity).toBeVisible();
      await expect.element(screen.getByText("68%")).toBeVisible();

      (opacity.element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");

      expect(streets.opacity).toBeCloseTo(0.69);
      await expect.element(screen.getByText("69%")).toBeVisible();
    });

    it("leaves out opacity for a dataset that says not to change it", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);
      await expect
        .element(screen.getByRole("slider", { name: "Opacity" }))
        .toBeVisible();

      runInAction(() =>
        streets.setTrait(CommonStrata.user, "disableOpacityControl", true)
      );

      await expect
        .element(screen.getByRole("slider", { name: "Opacity" }))
        .not.toBeInTheDocument();
    });

    it("warns of the dataset's problems loading, and shows them in a popup", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);
      runInAction(() =>
        terria.workbench.setItemErrors(streets, [
          new TerriaError({ title: "Tiles failed", message: "No **server**" })
        ])
      );

      await userEvent.click(
        screen.getByRole("button", { name: "Show problems loading this data" })
      );

      const problems = screen.getByRole("dialog", {
        name: "Problems loading Streets"
      });
      await expect.element(problems).toBeVisible();
      await expect.element(problems.getByText("Tiles failed")).toBeVisible();
      // Its message as the map writes it, in markdown
      await expect
        .element(problems.getByText("server", { exact: true }))
        .toHaveProperty("tagName", "STRONG");
    });

    it("says in a problem, and in what's behind it, who to write to", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);
      const writeTo = (about: string) =>
        `${about}: <feedbacklink email-message='write to {{email}}'/>`;
      runInAction(() =>
        terria.workbench.setItemErrors(streets, [
          new TerriaError({
            title: "Tiles failed",
            message: writeTo("Tiles"),
            originalError: new TerriaError({ message: writeTo("Server") })
          })
        ])
      );

      await userEvent.click(
        screen.getByRole("button", { name: "Show problems loading this data" })
      );
      const problems = screen.getByRole("dialog", {
        name: "Problems loading Streets"
      });
      await userEvent.click(
        problems.getByRole("button", { name: "Developer details" })
      );

      const email = terria.supportEmail;
      await expect
        .element(problems)
        .toMatchTextContent(`Tiles: write to ${email}`);
      await expect
        .element(problems)
        .toMatchTextContent(`Server: write to ${email}`);
    });

    it("gives focus back to its warning when the problems popup closes", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);
      runInAction(() =>
        terria.workbench.setItemErrors(streets, [
          new TerriaError({ title: "Tiles failed", message: "No server" })
        ])
      );
      const warning = screen.getByRole("button", {
        name: "Show problems loading this data"
      });
      const problems = screen.getByRole("dialog", {
        name: "Problems loading Streets"
      });

      await userEvent.click(warning);
      await expect.element(problems).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(warning).toHaveFocus();

      await userEvent.keyboard("{Enter}");
      await expect.element(problems).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(warning).toHaveFocus();
    });

    it("shows the errors behind a problem as developer details, on asking", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);
      runInAction(() =>
        terria.workbench.setItemErrors(streets, [
          new TerriaError({
            title: "Tiles failed",
            message: "No server",
            originalError: new TerriaError({
              title: "Request failed",
              message: "Status **503**",
              originalError: new Error("connect ECONNREFUSED")
            })
          })
        ])
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Show problems loading this data" })
      );
      const problems = screen.getByRole("dialog", {
        name: "Problems loading Streets"
      });
      const details = problems.getByRole("button", {
        name: "Developer details"
      });
      await expect.element(details).toHaveAttribute("aria-expanded", "false");

      await userEvent.click(details);

      // The error it came from, in markdown, and the one behind that, with
      // where it was thrown
      await expect
        .element(problems.getByText("503", { exact: true }))
        .toHaveProperty("tagName", "STRONG");
      await expect
        .element(problems.getByText("connect ECONNREFUSED", { exact: true }))
        .toBeVisible();
      await expect
        .element(problems.getByText(/^Error: connect ECONNREFUSED\s+at /))
        .toBeVisible();
    });

    it("has no developer details for a problem with nothing behind it", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);
      runInAction(() =>
        terria.workbench.setItemErrors(streets, [
          new TerriaError({ title: "Tiles failed", message: "No server" })
        ])
      );

      await userEvent.click(
        screen.getByRole("button", { name: "Show problems loading this data" })
      );

      const problems = screen.getByRole("dialog", {
        name: "Problems loading Streets"
      });
      await expect.element(problems.getByText("No server")).toBeVisible();
      expect(
        problems.getByRole("button", { name: "Developer details" }).query()
      ).toBeNull();
    });

    it("warns of no problems while it has none", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      await addDatasets(terria, ["Streets"]);

      await expect
        .element(screen.getByRole("button", { name: "Zoom to" }))
        .toBeVisible();
      await expect
        .element(
          screen.getByRole("button", {
            name: "Show problems loading this data"
          })
        )
        .not.toBeInTheDocument();
    });

    it("zooms the map to the dataset", async () => {
      const { terria, screen } = await renderOnMap(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);
      runInAction(() =>
        streets.setTrait(CommonStrata.user, "rectangle", {
          west: 150,
          south: -35,
          east: 152,
          north: -33
        })
      );

      await userEvent.click(screen.getByRole("button", { name: "Zoom to" }));

      // The map's view comes to the dataset's middle
      await expect
        .poll(
          () => {
            const view = terria.currentViewer.getCurrentCameraView().rectangle;
            return [
              CesiumMath.toDegrees((view.west + view.east) / 2),
              CesiumMath.toDegrees((view.south + view.north) / 2)
            ].map(Math.round);
          },
          { timeout: 5000 }
        )
        .toEqual([151, -34]);
    });

    it("can't zoom to a dataset that says not to", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);

      runInAction(() =>
        streets.setTrait(CommonStrata.user, "disableZoomTo", true)
      );

      await expect
        .element(screen.getByRole("button", { name: "Zoom to" }))
        .toBeDisabled();
    });

    it("shows what the dataset is about, in the catalogue", async () => {
      const { terria, viewState, screen } = await renderWithTerria(
        <Workbench />
      );
      const [streets] = await addDatasets(terria, ["Streets"]);

      await userEvent.click(screen.getByRole("button", { name: "About data" }));

      await expect.poll(() => viewState.previewedItem).toBe(streets);
      expect(viewState.explorerPanelIsVisible).toBe(true);
      expect(viewState.activeTabCategory).toBe("data-catalog");
    });

    it("can't show what a dataset is about when it says not to", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const [streets] = await addDatasets(terria, ["Streets"]);

      runInAction(() =>
        streets.setTrait(CommonStrata.user, "disableAboutData", true)
      );

      await expect
        .element(screen.getByRole("button", { name: "About data" }))
        .toBeDisabled();
    });
  });

  describe("its actions for every dataset", () => {
    it("hides every dataset, then shows them all again", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const items = await addDatasets(terria, ["Streets", "Suburbs"]);

      await userEvent.click(
        screen.getByRole("button", { name: "Disable All" })
      );
      expect(items.map((item) => item.show)).toEqual([false, false]);

      await userEvent.click(screen.getByRole("button", { name: "Enable All" }));
      expect(items.map((item) => item.show)).toEqual([true, true]);
    });

    it("closes every dataset, then opens them all again", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      const items = await addDatasets(terria, ["Streets", "Suburbs"]);
      runInAction(() =>
        items[0].setTrait(CommonStrata.user, "isOpenInWorkbench", true)
      );

      await userEvent.click(
        screen.getByRole("button", { name: "Collapse All" })
      );
      expect(items.map((item) => item.isOpenInWorkbench)).toEqual([
        false,
        false
      ]);

      await userEvent.click(screen.getByRole("button", { name: "Expand All" }));
      expect(items.map((item) => item.isOpenInWorkbench)).toEqual([true, true]);
    });

    it("removes every dataset from the map", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      await addDatasets(terria, ["Streets", "Suburbs"]);

      await userEvent.click(screen.getByRole("button", { name: "Remove All" }));

      expect(terria.workbench.items).toHaveLength(0);
      await expect
        .element(screen.getByRole("region", { name: /Datasets/ }))
        .not.toBeInTheDocument();
    });

    it("leaves out removing them all when the map's config hides it", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      await addDatasets(terria, ["Streets"]);
      await expect
        .element(screen.getByRole("button", { name: "Remove All" }))
        .toBeVisible();

      runInAction(() =>
        terria.elements.set("workbench-remove-all", { visible: false })
      );

      await expect
        .element(screen.getByRole("button", { name: "Remove All" }))
        .not.toBeInTheDocument();
    });

    it("names each action in a tooltip", async () => {
      const { terria, screen } = await renderWithTerria(<Workbench />);
      await addDatasets(terria, ["Streets"]);

      await userEvent.hover(screen.getByRole("button", { name: "Remove All" }));

      await expect
        .element(screen.getByRole("tooltip"))
        .toHaveTextContent("Remove All");
    });
  });
});

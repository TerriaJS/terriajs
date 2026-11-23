import { describe, expect, it } from "vitest";
import { ViewStateProvider } from "../../../../ReactViewModels/ViewStateContext";
import { addDatasets } from "../../../test/datasets";
import { expectClassNames } from "../../../test/expectClassNames";
import { renderWithTerria } from "../../../test/renderWithTerria";
import { createTerria } from "../../../test/terria";
import { SidePanel } from "../SidePanel";

describe("SidePanel", () => {
  it("lists the map's datasets under adding data", async () => {
    const { terria, screen } = await renderWithTerria(<SidePanel />);

    await addDatasets(terria, ["Streets"]);

    const datasets = screen.getByRole("region", { name: "Datasets (1)" });
    await expect.element(datasets).toBeVisible();
    const explore = screen.getByRole("button", { name: "Explore data" });
    expect(
      explore.element().compareDocumentPosition(datasets.element()) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("separates adding data from the datasets only while there are some", async () => {
    const { terria, screen } = await renderWithTerria(<SidePanel />);

    expect(screen.getByRole("separator").query()).toBeNull();

    await addDatasets(terria, ["Streets"]);

    // The workbench's own line, not one inside a dataset's card
    await expect
      .poll(
        () =>
          screen
            .getByRole("separator")
            .elements()
            .filter((line) => !line.closest(".tjs-workbench-item")).length
      )
      .toBe(1);
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <SidePanel className={className} />
        </ViewStateProvider>
      ),
      "tjs-side-panel"
    );
  });
});

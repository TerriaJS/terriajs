import ViewingControls from "../../../../lib/ReactViews/Workbench/Controls/ViewingControls";
import Terria from "../../../../lib/Models/Terria";
import ViewState from "../../../../lib/ReactViewModels/ViewState";
import SimpleCatalogItem from "../../../Helpers/SimpleCatalogItem";
import * as ViewingControlsMenu from "../../../../lib/ViewModels/ViewingControlsMenu";
import Icon from "../../../../lib/Styled/Icon";
import CatalogMemberMixin from "../../../../lib/ModelMixins/CatalogMemberMixin";
import ExportableMixin, {
  type ExportData
} from "../../../../lib/ModelMixins/ExportableMixin";
import MappableMixin, {
  type MapItem
} from "../../../../lib/ModelMixins/MappableMixin";
import CompositeCatalogItem from "../../../../lib/Models/Catalog/CatalogItems/CompositeCatalogItem";
import CommonStrata from "../../../../lib/Models/Definition/CommonStrata";
import CreateModel from "../../../../lib/Models/Definition/CreateModel";
import updateModelFromJson from "../../../../lib/Models/Definition/updateModelFromJson";
import mixTraits from "../../../../lib/Traits/mixTraits";
import CatalogMemberTraits from "../../../../lib/Traits/TraitsClasses/CatalogMemberTraits";
import ExportableTraits from "../../../../lib/Traits/TraitsClasses/ExportableTraits";
import MappableTraits from "../../../../lib/Traits/TraitsClasses/MappableTraits";

/** A layer with data to export, which is what offers the Export control. */
class ExportableCatalogItem extends ExportableMixin(
  CatalogMemberMixin(
    MappableMixin(
      CreateModel(
        mixTraits(ExportableTraits, MappableTraits, CatalogMemberTraits)
      )
    )
  )
) {
  protected forceLoadMapItems(): Promise<void> {
    return Promise.resolve();
  }
  mapItems: MapItem[] = [];
  protected get _canExportData(): boolean {
    return true;
  }
  protected _exportData(): Promise<ExportData | undefined> {
    return Promise.resolve(undefined);
  }
}

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

describe("ViewingControls", function () {
  let terria: Terria;
  let viewState: ViewState;

  beforeEach(function () {
    terria = new Terria();
    viewState = new ViewState({
      terria
    });
  });

  it("renders the viewing controls buttons", () => {
    const simpleItem = new SimpleCatalogItem("simple", terria);
    render(<ViewingControls viewState={viewState} item={simpleItem} />);

    expect(
      screen.getByRole("button", { name: "workbench.zoomTo" })
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "workbench.previewItem" })
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "workbench.showMoreActionsTitle" })
    ).toBeVisible();
  });

  it("shows viewing controls added through `viewState.globalViewingControls`", async () => {
    const simpleItem = new SimpleCatalogItem("simple", terria);

    ViewingControlsMenu.addMenuItem(viewState, () => ({
      name: "View details",
      icon: Icon.GLYPHS.eye,
      iconTitle: "View more details",
      onClick: () => {}
    }));
    render(<ViewingControls viewState={viewState} item={simpleItem} />);

    await userEvent.click(
      screen.getByRole("button", { name: "workbench.showMoreActionsTitle" })
    );

    expect(screen.getByText("View details")).toBeVisible();
    expect(screen.getByTitle("View more details")).toBeVisible();
  });

  it("should close menu on click outside", async () => {
    const simpleItem = new SimpleCatalogItem("simple", terria);

    ViewingControlsMenu.addMenuItem(viewState, () => ({
      name: "View details",
      icon: Icon.GLYPHS.eye,
      iconTitle: "View more details",
      onClick: () => {}
    }));

    render(<ViewingControls viewState={viewState} item={simpleItem} />);

    await userEvent.click(
      screen.getByRole("button", {
        name: "workbench.showMoreActionsTitle"
      })
    );

    expect(screen.getByText("View details")).toBeVisible();

    await userEvent.click(
      screen.getByRole("button", {
        name: "workbench.previewItem"
      })
    );

    expect(screen.queryByText("View details")).not.toBeInTheDocument();
  });

  // Exporting is the one thing in the menu an application that hides the menu
  // still wants offered, so it takes the menu's place rather than going with
  // it. See `workbench-item-menu`.
  describe("with the menu hidden", () => {
    const hidden = { visible: false };

    it("offers Export in the menu's place for a layer that can export", () => {
      const item = new ExportableCatalogItem("exportable", terria);
      render(
        <ViewingControls
          viewState={viewState}
          item={item}
          menuElementConfig={hidden}
        />
      );

      expect(
        screen.queryByRole("button", { name: "workbench.showMoreActionsTitle" })
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "workbench.exportDataTitle" })
      ).toBeVisible();
    });

    it("ignores Export while an export is still running", async () => {
      const item = new ExportableCatalogItem("exportable", terria);
      let finish: (data: ExportData | undefined) => void = () => {};
      const exportData = spyOn(item, "exportData").and.returnValue(
        new Promise((resolve) => (finish = resolve))
      );
      render(
        <ViewingControls
          viewState={viewState}
          item={item}
          menuElementConfig={hidden}
        />
      );
      const button = screen.getByRole("button", {
        name: "workbench.exportDataTitle"
      });

      await userEvent.click(button);
      await userEvent.click(button);
      expect(exportData).toHaveBeenCalledTimes(1);
      expect(button).toBeDisabled();

      finish(undefined);
      await waitFor(() => {
        if ((button as HTMLButtonElement).disabled) throw new Error("busy");
      });
      expect(button).toBeEnabled();
      await userEvent.click(button);
      expect(exportData).toHaveBeenCalledTimes(2);
    });

    // An extracted document arrives on the workbench as a composite of its
    // page images and a layer for each kind of boundary drawn on them.
    it("offers Export for a composite whose one member has data", () => {
      const member = new ExportableCatalogItem("boundary", terria);
      terria.addModel(member);
      const composite = new CompositeCatalogItem("composite", terria);
      composite.setTrait(CommonStrata.definition, "members", ["boundary"]);
      render(
        <ViewingControls
          viewState={viewState}
          item={composite}
          menuElementConfig={hidden}
        />
      );

      expect(
        screen.getByRole("button", { name: "workbench.exportDataTitle" })
      ).toBeVisible();
    });

    it("offers Export for a composite with two GeoJSON members", async () => {
      const composite = new CompositeCatalogItem("composite-geojson", terria);
      updateModelFromJson(composite, CommonStrata.definition, {
        members: ["site", "lot"].map((id) => ({
          id,
          type: "geojson",
          geoJsonData: {
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                properties: { layer: id },
                geometry: { type: "Point", coordinates: [151, -33] }
              }
            ]
          }
        }))
      });
      await composite.loadMapItems();
      render(
        <ViewingControls
          viewState={viewState}
          item={composite}
          menuElementConfig={hidden}
        />
      );

      expect(
        screen.getByRole("button", { name: "workbench.exportDataTitle" })
      ).toBeVisible();
    });

    // The composite zips them, so both are offered as one.
    it("offers Export for a composite with two members that have data", () => {
      for (const id of ["one", "two"]) {
        terria.addModel(new ExportableCatalogItem(id, terria));
      }
      const composite = new CompositeCatalogItem("composite-two", terria);
      composite.setTrait(CommonStrata.definition, "members", ["one", "two"]);
      render(
        <ViewingControls
          viewState={viewState}
          item={composite}
          menuElementConfig={hidden}
        />
      );

      expect(
        screen.getByRole("button", { name: "workbench.exportDataTitle" })
      ).toBeVisible();
    });

    it("offers nothing in its place for a layer that cannot export", () => {
      const item = new SimpleCatalogItem("simple", terria);
      render(
        <ViewingControls
          viewState={viewState}
          item={item}
          menuElementConfig={hidden}
        />
      );

      expect(
        screen.queryByRole("button", { name: "workbench.exportDataTitle" })
      ).not.toBeInTheDocument();
    });
  });

  // An application that keeps the menu keeps exporting there, where it has
  // always been.
  it("leaves Export in the menu while the menu is shown", () => {
    const item = new ExportableCatalogItem("exportable", terria);
    render(<ViewingControls viewState={viewState} item={item} />);

    expect(
      screen.getByRole("button", { name: "workbench.showMoreActionsTitle" })
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "workbench.exportDataTitle" })
    ).not.toBeInTheDocument();
  });
});

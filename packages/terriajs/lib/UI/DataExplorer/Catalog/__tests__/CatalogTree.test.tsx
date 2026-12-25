import { runInAction } from "mobx";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import CatalogGroup from "../../../../Models/Catalog/CatalogGroup";
import TerriaReference from "../../../../Models/Catalog/CatalogReferences/TerriaReference";
import UrlTemplateImageryCatalogItem from "../../../../Models/Catalog/CatalogItems/UrlTemplateImageryCatalogItem";
import ArcGisMapServerCatalogGroup from "../../../../Models/Catalog/Esri/ArcGisMapServerCatalogGroup";
import WebMapServiceCatalogGroup from "../../../../Models/Catalog/Ows/WebMapServiceCatalogGroup";
import CommonStrata from "../../../../Models/Definition/CommonStrata";
import type Terria from "../../../../Models/Terria";
import { addCatalog } from "../../../test/catalog";
import { network } from "../../../test/network";
import { renderWithTerria } from "../../../test/renderWithTerria";
import { CatalogTree } from "../CatalogTree";

const CATALOG = [
  {
    name: "Boundaries",
    members: [
      { name: "Suburbs" },
      { name: "Statistical areas", members: [{ name: "SA2" }] }
    ]
  },
  { name: "Roads" }
];

// A WMS server's capabilities, with one layer
const CAPABILITIES = `<WMS_Capabilities version="1.3.0" xmlns="http://www.opengis.net/wms" xmlns:xlink="http://www.w3.org/1999/xlink">
  <Service><Name>WMS</Name><Title>Maps</Title></Service>
  <Capability>
    <Request>
      <GetMap>
        <Format>image/png</Format>
        <DCPType><HTTP><Get><OnlineResource xlink:href="https://wms.invalid"/></Get></HTTP></DCPType>
      </GetMap>
    </Request>
    <Layer>
      <Name>rainfall</Name>
      <Title>Rainfall</Title>
      <CRS>EPSG:3857</CRS>
    </Layer>
  </Capability>
</WMS_Capabilities>`;

const boundaries = (terria: Terria): CatalogGroup =>
  terria.getModelById(CatalogGroup, "/Boundaries") as CatalogGroup;

describe("CatalogTree", () => {
  it("lists the catalogue's groups and datasets, without the user's own data", async () => {
    const { screen } = await renderWithTerria(<CatalogTree />, (terria) => {
      addCatalog(terria, CATALOG);
      // Joins the catalogue as the user adds their first dataset
      runInAction(() =>
        terria
          .getModelById(CatalogGroup, "/")
          ?.add(CommonStrata.user, terria.catalog.userAddedDataGroup)
      );
    });

    const tree = screen.getByRole("treegrid", { name: "Data Catalogue" });
    await expect
      .element(tree.getByRole("button", { name: /^Expand Boundaries/ }))
      .toBeVisible();
    await expect
      .element(tree.getByRole("row", { name: "Roads" }))
      .toBeVisible();
    expect(tree.getByRole("row").all()).toHaveLength(2);
  });

  it("opens a group to show its members", async () => {
    const { terria, screen } = await renderWithTerria(
      <CatalogTree />,
      (terria) => addCatalog(terria, CATALOG)
    );

    await screen.getByRole("button", { name: /^Expand Boundaries/ }).click();

    await expect
      .element(screen.getByRole("row", { name: "Suburbs" }))
      .toBeVisible();
    await expect
      .element(
        screen.getByRole("button", { name: /^Expand Statistical areas/ })
      )
      .toBeVisible();
    expect(boundaries(terria).isOpen).toBe(true);
  });

  it("opens a group on the right arrow key, and closes it on the left", async () => {
    const { screen } = await renderWithTerria(<CatalogTree />, (terria) =>
      addCatalog(terria, [
        { name: "Boundaries", members: [{ name: "Suburbs" }] }
      ])
    );
    const group = screen.getByRole("row", { name: /^Boundaries/ });
    await expect.element(group).toBeVisible();
    await userEvent.tab();
    await expect.element(group).toHaveFocus();

    await userEvent.keyboard("{ArrowRight}");
    await expect
      .element(screen.getByRole("row", { name: "Suburbs" }))
      .toBeVisible();

    await userEvent.keyboard("{ArrowLeft}");
    await expect
      .element(screen.getByRole("row", { name: "Suburbs" }))
      .not.toBeInTheDocument();
  });

  it("closes an open group", async () => {
    const { terria, screen } = await renderWithTerria(
      <CatalogTree />,
      (terria) => {
        addCatalog(terria, CATALOG);
        runInAction(() =>
          boundaries(terria).setTrait(CommonStrata.user, "isOpen", true)
        );
      }
    );
    await expect
      .element(screen.getByRole("row", { name: "Suburbs" }))
      .toBeVisible();

    await screen.getByRole("button", { name: /^Collapse Boundaries/ }).click();

    await expect
      .element(screen.getByRole("row", { name: "Suburbs" }))
      .not.toBeInTheDocument();
    expect(boundaries(terria).isOpen).toBe(false);
  });

  it("previews the dataset chosen", async () => {
    const { terria, viewState, screen } = await renderWithTerria(
      <CatalogTree />,
      (terria) => addCatalog(terria, CATALOG)
    );
    const roads = screen.getByRole("row", { name: "Roads" });

    await userEvent.click(roads);

    await expect.element(roads).toHaveAttribute("aria-selected", "true");
    expect(viewState.previewedItem).toBe(
      terria.getModelById(UrlTemplateImageryCatalogItem, "/Roads")
    );
  });

  it("names each group with how many datasets it holds, in its subgroups too", async () => {
    const { screen } = await renderWithTerria(<CatalogTree />, (terria) =>
      addCatalog(terria, CATALOG)
    );

    await expect
      .element(screen.getByRole("row", { name: "Boundaries, 2 datasets" }))
      .toBeVisible();
  });

  it("names a group whose members haven't loaded without a count", async () => {
    const { screen } = await renderWithTerria(<CatalogTree />, (terria) => {
      const wms = new WebMapServiceCatalogGroup("/Maps", terria);
      runInAction(() => {
        wms.setTrait(CommonStrata.definition, "name", "Maps");
        wms.setTrait(CommonStrata.definition, "url", "https://wms.invalid");
        terria.addModel(wms);
        terria
          .getModelById(CatalogGroup, "/")
          ?.add(CommonStrata.definition, wms);
      });
    });

    await expect
      .element(screen.getByRole("row", { name: "Maps", exact: true }))
      .toBeVisible();
  });

  it("names a group with an unloaded subgroup with at least the datasets known", async () => {
    const { screen } = await renderWithTerria(<CatalogTree />, (terria) => {
      addCatalog(terria, [{ name: "Hazards", members: [{ name: "Flood" }] }]);
      // A group by reference, not yet loaded
      const reference = new TerriaReference("/Hazards/Fire", terria);
      runInAction(() => {
        reference.setTrait(CommonStrata.definition, "name", "Fire");
        reference.setTrait(CommonStrata.definition, "isGroup", true);
        terria.addModel(reference);
        terria
          .getModelById(CatalogGroup, "/Hazards")
          ?.add(CommonStrata.definition, reference);
      });
    });

    await expect
      .element(screen.getByRole("row", { name: "Hazards, at least 1 dataset" }))
      .toBeVisible();
  });

  it("says so inside an open group that's empty", async () => {
    const { screen, viewState } = await renderWithTerria(
      <CatalogTree />,
      (terria) => addCatalog(terria, [{ name: "Archive", members: [] }])
    );

    await screen.getByRole("button", { name: /^Expand Archive/ }).click();

    const empty = screen.getByRole("row", { name: "This group is empty" });
    await expect.element(empty).toBeVisible();
    // Nothing to preview
    await empty.click();
    expect(viewState.previewedItem).toBeUndefined();
  });

  it("shows a group loading inside it while open, on its row while closed, then its members", async () => {
    // The WMS server answers GetCapabilities when the test lets it
    let respond = (): void => {};
    const answered = new Promise<void>((resolve) => {
      respond = resolve;
    });
    network.use(
      http.get("https://wms.invalid/", async () => {
        await answered;
        return HttpResponse.xml(CAPABILITIES);
      })
    );
    const { screen } = await renderWithTerria(<CatalogTree />, (terria) => {
      const wms = new WebMapServiceCatalogGroup("/Maps", terria);
      runInAction(() => {
        wms.setTrait(CommonStrata.definition, "name", "Maps");
        wms.setTrait(CommonStrata.definition, "url", "https://wms.invalid");
        terria.addModel(wms);
        terria
          .getModelById(CatalogGroup, "/")
          ?.add(CommonStrata.definition, wms);
      });
    });

    const maps = screen.getByRole("row", { name: "Maps" });
    await screen.getByRole("button", { name: /^Expand Maps/ }).click();

    await expect
      .element(screen.getByRole("progressbar", { name: "Loading…" }))
      .toBeVisible();
    expect(maps.getByRole("progressbar").query()).toBeNull();
    await screen.getByRole("button", { name: /^Collapse Maps/ }).click();
    await expect
      .element(maps.getByRole("progressbar", { name: "Loading…" }))
      .toBeVisible();
    await screen.getByRole("button", { name: /^Expand Maps/ }).click();
    respond();
    await expect
      .element(screen.getByRole("row", { name: "Rainfall" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("progressbar", { name: "Loading…" }))
      .not.toBeInTheDocument();
  });

  it("loads a group that's open from the start", async () => {
    network.use(
      http.get("https://open.invalid/", () => HttpResponse.xml(CAPABILITIES))
    );
    const { screen } = await renderWithTerria(<CatalogTree />, (terria) => {
      const wms = new WebMapServiceCatalogGroup("/Maps", terria);
      runInAction(() => {
        wms.setTrait(CommonStrata.definition, "name", "Maps");
        // Not another test's: capabilities are cached by URL
        wms.setTrait(CommonStrata.definition, "url", "https://open.invalid");
        wms.setTrait(CommonStrata.definition, "isOpen", true);
        terria.addModel(wms);
        terria
          .getModelById(CatalogGroup, "/")
          ?.add(CommonStrata.definition, wms);
      });
    });

    await expect
      .element(screen.getByRole("row", { name: "Rainfall" }))
      .toBeVisible();
  });

  it("keeps saying inside an open group that it couldn't load while it loads again, with its retry pending", async () => {
    // The map server can't be reached; the second time, it answers only once
    // the test lets it
    let requests = 0;
    let answer = (): void => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    network.use(
      http.get("https://arcgis.invalid/MapServer", async () => {
        requests += 1;
        if (requests > 1) await answered;
        return HttpResponse.error();
      })
    );
    const { screen } = await renderWithTerria(<CatalogTree />, (terria) => {
      const group = new ArcGisMapServerCatalogGroup("/Maps", terria);
      runInAction(() => {
        group.setTrait(CommonStrata.definition, "name", "Maps");
        group.setTrait(
          CommonStrata.definition,
          "url",
          "https://arcgis.invalid/MapServer"
        );
        terria.addModel(group);
        terria
          .getModelById(CatalogGroup, "/")
          ?.add(CommonStrata.definition, group);
      });
    });

    await screen.getByRole("button", { name: /^Expand Maps/ }).click();
    const note = screen.getByRole("row", {
      name: /^This group couldn't be loaded/
    });
    await note.getByRole("button", { name: "Retry" }).click();

    // A string name with an ellipsis doesn't match: the locator escapes it
    await expect
      .element(note.getByRole("progressbar", { name: /^Loading/ }))
      .toBeVisible();
    // Its group shows no loading row of its own
    expect(screen.getByRole("progressbar").elements()).toHaveLength(1);
    answer();
    await expect
      .element(note.getByRole("button", { name: "Retry" }))
      .toBeVisible();
  });

  it("says inside an open group that it couldn't load, with a button to load it again, and marks it on its row while closed", async () => {
    // The map server can't be reached, then answers
    let isDown = true;
    network.use(
      http.get("https://arcgis.invalid/MapServer", () =>
        isDown
          ? HttpResponse.error()
          : HttpResponse.json({
              layers: [{ id: 0, name: "Rainfall", parentLayerId: -1 }]
            })
      )
    );
    const { screen } = await renderWithTerria(<CatalogTree />, (terria) => {
      const group = new ArcGisMapServerCatalogGroup("/Maps", terria);
      runInAction(() => {
        group.setTrait(CommonStrata.definition, "name", "Maps");
        group.setTrait(
          CommonStrata.definition,
          "url",
          "https://arcgis.invalid/MapServer"
        );
        terria.addModel(group);
        terria
          .getModelById(CatalogGroup, "/")
          ?.add(CommonStrata.definition, group);
      });
    });

    await screen.getByRole("button", { name: /^Expand Maps/ }).click();
    // A string name with an apostrophe doesn't match: the locator escapes it
    const rowRetry = screen
      .getByRole("row", { name: "Maps" })
      .getByRole("button", { name: /^Couldn't load this group. Retry$/ });
    const note = screen.getByRole("row", {
      name: /^This group couldn't be loaded/
    });
    await expect.element(note).toBeVisible();
    expect(rowRetry.query()).toBeNull();
    await screen.getByRole("button", { name: /^Collapse Maps/ }).click();
    await expect.element(rowRetry).toBeVisible();
    await screen.getByRole("button", { name: /^Expand Maps/ }).click();
    // The note can be reached from its group with the keyboard
    await screen.getByRole("row", { name: "Maps" }).click();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(note).toHaveFocus();
    isDown = false;
    await note.getByRole("button", { name: "Retry" }).click();

    await expect
      .element(screen.getByRole("row", { name: "Rainfall" }))
      .toBeVisible();
    await expect.element(note).not.toBeInTheDocument();
  });
});

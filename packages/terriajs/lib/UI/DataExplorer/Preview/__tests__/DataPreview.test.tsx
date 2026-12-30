import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { runInAction } from "mobx";
import { http, HttpResponse } from "msw";
import { userEvent } from "vitest/browser";
import ArcGisMapServerCatalogItem from "../../../../Models/Catalog/Esri/ArcGisMapServerCatalogItem";
import CatalogGroup from "../../../../Models/Catalog/CatalogGroup";
import CommonStrata from "../../../../Models/Definition/CommonStrata";
import { BaseModel } from "../../../../Models/Definition/Model";
import type Terria from "../../../../Models/Terria";
import { ViewStateProvider } from "../../../../ReactViewModels/ViewStateContext";
import type ViewState from "../../../../ReactViewModels/ViewState";
import { addCatalog } from "../../../test/catalog";
import { expectClassNames } from "../../../test/expectClassNames";
import { renderWithTerria } from "../../../test/renderWithTerria";
import { network } from "../../../test/network";
import { createTerria } from "../../../test/terria";
import { DataPreview } from "../DataPreview";
import { Preview, type PreviewRendererProps } from "../Preview";
import { PreviewRenderersProvider } from "../PreviewRenderers";

const CATALOG = [{ name: "Boundaries", members: [{ name: "Suburbs" }] }];

const preview = async (viewState: ViewState, id: string): Promise<void> => {
  const member = viewState.terria.getModelById(BaseModel, id);
  if (!member) throw new Error(`No ${id} in the catalogue`);
  (await viewState.viewCatalogMember(member)).throwIfError();
};

// An app's own preview for a type, recomposing the preview's parts
const renderer = (note: string) => {
  const AppPreview = ({ previewed }: PreviewRendererProps): ReactElement => (
    <Preview previewed={previewed}>
      <Preview.Title />
      <p>{note}</p>
    </Preview>
  );
  return AppPreview;
};

const DATASET = "url-template-imagery";

const SUBURBS = "/Boundaries/Suburbs";

// The catalogue, with Suburbs described as the map's config gives it
const describedCatalog =
  (traits: Record<string, unknown>) =>
  (terria: Terria): void => {
    addCatalog(terria, CATALOG);
    const suburbs = terria.getModelById(BaseModel, SUBURBS);
    runInAction(() => {
      for (const [trait, value] of Object.entries(traits))
        suburbs?.setTrait(CommonStrata.definition, trait as never, value);
    });
  };

// A map server's layer, which the preview loads from it
const ARCGIS = "https://arcgis.invalid/MapServer";
const arcgisLayer = (terria: Terria): void => {
  const layer = new ArcGisMapServerCatalogItem("/Rainfall", terria);
  runInAction(() => {
    layer.setTrait(CommonStrata.definition, "name", "Rainfall");
    layer.setTrait(CommonStrata.definition, "url", `${ARCGIS}/0`);
    terria.addModel(layer);
    terria.getModelById(CatalogGroup, "/")?.add(CommonStrata.definition, layer);
  });
};

const LAYER_JSON = {
  id: 0,
  name: "Rainfall",
  type: "Feature Layer",
  extent: {
    xmin: 140,
    ymin: -40,
    xmax: 150,
    ymax: -30,
    spatialReference: { wkid: 4326 }
  }
};
const SERVICE_JSON = {
  layers: [{ id: 0, name: "Rainfall", parentLayerId: -1 }],
  spatialReference: { wkid: 4326 },
  fullExtent: { ...LAYER_JSON.extent }
};

// What the map server answers for each of its addresses
const mapServer = (path: string): object => {
  if (path.endsWith("/legend")) return { layers: [] };
  if (path.endsWith("/layers")) return { layers: [LAYER_JSON] };
  if (path.endsWith("/0")) return LAYER_JSON;
  return SERVICE_JSON;
};
const GROUP = "group";

describe("DataPreview", () => {
  it("asks for a dataset to preview while nothing is", async () => {
    await renderWithTerria(<DataPreview />);

    await expect
      .element(page.getByText("Select a dataset to see its details"))
      .toBeVisible();
  });

  it("shows what's previewed under its name", async () => {
    const { viewState } = await renderWithTerria(<DataPreview />, (terria) =>
      addCatalog(terria, CATALOG)
    );

    await preview(viewState, "/Boundaries/Suburbs");

    await expect
      .element(page.getByRole("heading", { name: "Suburbs" }))
      .toBeVisible();
    await expect
      .element(page.getByText("Select a dataset to see its details"))
      .not.toBeInTheDocument();
  });

  it("shows an app's preview for a type in place of its own, and its own for the others", async () => {
    const { viewState } = await renderWithTerria(
      <PreviewRenderersProvider renderers={{ [DATASET]: renderer("Tiles") }}>
        <DataPreview />
      </PreviewRenderersProvider>,
      (terria) => addCatalog(terria, CATALOG)
    );

    await preview(viewState, "/Boundaries/Suburbs");
    await expect.element(page.getByText("Tiles")).toBeVisible();
    await expect
      .element(page.getByRole("heading", { name: "Suburbs" }))
      .toBeVisible();

    await preview(viewState, "/Boundaries");
    await expect
      .element(page.getByRole("heading", { name: "Boundaries" }))
      .toBeVisible();
    await expect.element(page.getByText("Tiles")).not.toBeInTheDocument();
  });

  it("takes a type's preview from the nearest app's previews, and the rest from further out", async () => {
    const { viewState } = await renderWithTerria(
      <PreviewRenderersProvider
        renderers={{
          [DATASET]: renderer("Outer tiles"),
          [GROUP]: renderer("Outer group")
        }}
      >
        <PreviewRenderersProvider
          renderers={{ [DATASET]: renderer("Inner tiles") }}
        >
          <DataPreview />
        </PreviewRenderersProvider>
      </PreviewRenderersProvider>,
      (terria) => addCatalog(terria, CATALOG)
    );

    await preview(viewState, "/Boundaries/Suburbs");
    await expect.element(page.getByText("Inner tiles")).toBeVisible();
    await expect.element(page.getByText("Outer tiles")).not.toBeInTheDocument();

    await preview(viewState, "/Boundaries");
    await expect.element(page.getByText("Outer group")).toBeVisible();
  });

  it("shows where what's previewed is in the catalogue", async () => {
    const { viewState } = await renderWithTerria(<DataPreview />, (terria) =>
      addCatalog(terria, CATALOG)
    );

    await preview(viewState, "/Boundaries/Suburbs");

    const trail = page.getByRole("navigation", {
      name: "Where it is in the catalogue"
    });
    await expect
      .element(trail.getByRole("link", { name: "Boundaries" }))
      .toBeVisible();
    await expect
      .element(trail.getByText("Suburbs"))
      .toHaveAttribute("aria-current", "page");
  });

  it("previews a group pressed in the trail", async () => {
    const { viewState } = await renderWithTerria(<DataPreview />, (terria) =>
      addCatalog(terria, CATALOG)
    );

    await preview(viewState, "/Boundaries/Suburbs");
    await page.getByRole("link", { name: "Boundaries" }).click();

    await expect
      .element(page.getByRole("heading", { name: "Boundaries" }))
      .toBeVisible();
  });

  it("shows an app's preview for a kind of member, unless its type has its own", async () => {
    const { viewState } = await renderWithTerria(
      <PreviewRenderersProvider
        renderers={{ [GROUP]: renderer("This group") }}
        defaults={{ group: renderer("Any group"), item: renderer("Any item") }}
      >
        <DataPreview />
      </PreviewRenderersProvider>,
      (terria) => addCatalog(terria, CATALOG)
    );

    await preview(viewState, "/Boundaries/Suburbs");
    await expect.element(page.getByText("Any item")).toBeVisible();

    await preview(viewState, "/Boundaries");
    await expect.element(page.getByText("This group")).toBeVisible();
    await expect.element(page.getByText("Any group")).not.toBeInTheDocument();
  });

  it("has its base class, and keeps one it's given", async () => {
    const { viewState } = createTerria();
    await expectClassNames(
      (className) => (
        <ViewStateProvider viewState={viewState}>
          <DataPreview className={className} />
        </ViewStateProvider>
      ),
      "tjs-data-preview"
    );
  });

  it("gives a preview and its title their base classes, keeping ones they're given", async () => {
    const { terria } = createTerria();
    addCatalog(terria, CATALOG);
    const suburbs = terria.getModelById(BaseModel, "/Boundaries/Suburbs");
    if (!suburbs) throw new Error("No suburbs in the catalogue");

    await expectClassNames(
      (className) => <Preview previewed={suburbs} className={className} />,
      "tjs-preview"
    );
    const title = await renderWithTerria(
      <Preview previewed={suburbs}>
        <Preview.Title className="map-own" />
      </Preview>
    );
    expect([
      ...title.screen.getByRole("heading", { name: "Suburbs" }).element()
        .classList
    ]).toEqual(expect.arrayContaining(["tjs-preview__title", "map-own"]));
  });

  it("shows what's previewed's description", async () => {
    const { viewState } = await renderWithTerria(
      <DataPreview />,
      describedCatalog({ description: "Suburb **boundaries** from 2021." })
    );

    await preview(viewState, SUBURBS);

    await expect
      .element(page.getByText("boundaries", { exact: true }))
      .toBeVisible();
  });

  it("shows a long description in full", async () => {
    const long = Array.from(
      { length: 40 },
      (_, i) => `Sentence ${i + 1} about the suburbs and how they were drawn.`
    ).join(" ");
    const { viewState } = await renderWithTerria(
      <DataPreview />,
      describedCatalog({ description: long })
    );

    await preview(viewState, SUBURBS);

    await expect
      .element(page.getByText(/Sentence 40 about the suburbs/))
      .toBeVisible();
    await expect
      .element(page.getByRole("link", { name: "Show more" }))
      .not.toBeInTheDocument();
  });

  it("shows the custom components a description has", async () => {
    const { viewState } = await renderWithTerria(
      <DataPreview />,
      describedCatalog({
        description:
          '<collapsible title="Method"><p>Surveyed on foot.</p></collapsible>'
      })
    );

    await preview(viewState, SUBURBS);

    await userEvent.click(page.getByRole("button", { name: "Method" }));
    await expect.element(page.getByText("Surveyed on foot.")).toBeVisible();
  });

  it("opens nothing in a description because it was open in the last one", async () => {
    const ids = [SUBURBS, "/Boundaries/Rivers"];
    const { viewState } = await renderWithTerria(<DataPreview />, (terria) => {
      addCatalog(terria, [
        {
          name: "Boundaries",
          members: [{ name: "Suburbs" }, { name: "Rivers" }]
        }
      ]);
      runInAction(() =>
        ids.forEach((id) =>
          terria
            .getModelById(BaseModel, id)
            ?.setTrait(
              CommonStrata.definition,
              "description" as never,
              '<collapsible title="Sources">Survey</collapsible>'
            )
        )
      );
    });
    // Both loaded, so neither shows it's loading in between
    await preview(viewState, ids[1]);
    await preview(viewState, ids[0]);
    const sources = page.getByRole("button", { name: "Sources" });
    await userEvent.click(sources);
    await expect.element(sources).toHaveAttribute("aria-expanded", "true");

    await preview(viewState, ids[1]);

    await expect
      .element(page.getByRole("heading", { name: "Rivers" }))
      .toBeVisible();
    await expect.element(sources).toHaveAttribute("aria-expanded", "false");
  });

  it("nests its headings under the explorer's, the description's own under it", async () => {
    const { viewState } = await renderWithTerria(
      <DataPreview />,
      describedCatalog({
        description:
          "<h2>Disclaimer</h2><p>Not surveyed.</p><h3>Sources</h3><p>Census.</p>"
      })
    );

    await preview(viewState, SUBURBS);

    await expect
      .element(page.getByRole("heading", { name: "Sources" }))
      .toBeVisible();
    expect(
      ["Suburbs", "Disclaimer", "Sources"].map(
        (name) =>
          page.getByRole("heading", { name, exact: true }).element().tagName
      )
    ).toEqual(["H3", "H4", "H5"]);
  });

  it("says when it may be having issues, or that its provider knows more", async () => {
    const { viewState } = await renderWithTerria(
      <DataPreview />,
      describedCatalog({ isExperiencingIssues: true })
    );

    await preview(viewState, SUBURBS);

    await expect
      .element(
        page.getByText("This dataset may currently be experiencing issues")
      )
      .toBeVisible();
    await expect
      .element(page.getByText(/Please contact the provider of this data/))
      .toBeVisible();
  });

  it("shows it's loading what's previewed while it does", async () => {
    let respond = (): void => {};
    const answered = new Promise<void>((resolve) => {
      respond = resolve;
    });
    network.use(
      http.get(`${ARCGIS}*`, async ({ request }) => {
        await answered;
        return HttpResponse.json(mapServer(new URL(request.url).pathname));
      })
    );
    const { viewState } = await renderWithTerria(<DataPreview />, arcgisLayer);

    void preview(viewState, "/Rainfall");

    await expect
      .element(page.getByRole("status", { name: "Loading details" }))
      .toBeVisible();
    respond();
    await expect
      .element(page.getByRole("status", { name: "Loading details" }))
      .not.toBeInTheDocument();
    await expect
      .element(page.getByRole("heading", { name: "Rainfall" }))
      .toBeVisible();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  });

  it("says what's previewed couldn't load, and loads it again on asking", async () => {
    let isDown = true;
    network.use(
      http.get(`${ARCGIS}*`, ({ request }) =>
        isDown
          ? HttpResponse.error()
          : HttpResponse.json(mapServer(new URL(request.url).pathname))
      )
    );
    const { viewState } = await renderWithTerria(<DataPreview />, arcgisLayer);
    const rainfall = viewState.terria.getModelById(BaseModel, "/Rainfall");
    if (!rainfall) throw new Error("No /Rainfall in the catalogue");

    await viewState.viewCatalogMember(rainfall);
    // A string name with an apostrophe doesn't match: the locator escapes it
    await expect
      .element(page.getByText(/^Couldn't load this dataset$/))
      .toBeVisible();
    isDown = false;
    await userEvent.click(page.getByRole("button", { name: "Retry" }));

    await expect
      .element(page.getByText(/^Couldn't load this dataset$/))
      .not.toBeInTheDocument();
    await expect
      .element(page.getByRole("heading", { name: "Rainfall" }))
      .toBeVisible();
  });

  it("keeps showing what the catalogue says about what's previewed when it couldn't load", async () => {
    network.use(http.get(`${ARCGIS}*`, () => HttpResponse.error()));
    const { viewState } = await renderWithTerria(<DataPreview />, (terria) => {
      arcgisLayer(terria);
      const rainfall = terria.getModelById(BaseModel, "/Rainfall");
      runInAction(() => {
        rainfall?.setTrait(
          CommonStrata.definition,
          "description",
          "Monthly rainfall totals"
        );
      });
    });
    const rainfall = viewState.terria.getModelById(BaseModel, "/Rainfall");
    if (!rainfall) throw new Error("No /Rainfall in the catalogue");

    await viewState.viewCatalogMember(rainfall);

    await expect
      .element(page.getByText(/^Couldn't load this dataset$/))
      .toBeVisible();
    await expect
      .element(page.getByText("Monthly rainfall totals"))
      .toBeVisible();
  });
});

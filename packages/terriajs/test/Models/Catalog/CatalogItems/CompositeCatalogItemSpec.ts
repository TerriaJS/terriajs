import i18next from "i18next";
import { runInAction } from "mobx";
import { http, HttpResponse } from "msw";
import CompositeCatalogItem from "../../../../lib/Models/Catalog/CatalogItems/CompositeCatalogItem";
import GeoJsonCatalogItem from "../../../../lib/Models/Catalog/CatalogItems/GeoJsonCatalogItem";
import WebMapServiceCatalogItem from "../../../../lib/Models/Catalog/Ows/WebMapServiceCatalogItem";
import CommonStrata from "../../../../lib/Models/Definition/CommonStrata";
import updateModelFromJson from "../../../../lib/Models/Definition/updateModelFromJson";
import Terria from "../../../../lib/Models/Terria";
import { JsonObject } from "../../../../lib/Core/Json";
import { BlobReader, Uint8ArrayWriter, ZipReader } from "@zip.js/zip.js";
import { worker } from "../../../mocks/browser";
import TerriaError from "../../../../lib/Core/TerriaError";

import bikeracksJson from "../../../../wwwroot/test/GeoJSON/bike_racks.geojson" with { type: "json" };
import singleMetadataUrl from "../../../../wwwroot/test/WMS/single_metadata_url.xml";

describe("CompositeCatalogItem", function () {
  let terria: Terria;
  let composite: CompositeCatalogItem;

  beforeEach(function () {
    terria = new Terria({
      baseUrl: "./"
    });
    composite = new CompositeCatalogItem("test", terria);

    worker.use(
      http.get("test/GeoJSON/bike_racks.geojson", () =>
        HttpResponse.json(bikeracksJson)
      ),
      http.get("test/WMS/single_metadata_url.xml", () =>
        HttpResponse.xml(singleMetadataUrl)
      )
    );
  });

  it("loads map items after members are added", async function () {
    const item1 = new GeoJsonCatalogItem("item1", terria);
    const item2 = new WebMapServiceCatalogItem("item2", terria);
    const item3 = new WebMapServiceCatalogItem("item3", terria);

    runInAction(() => {
      item1.setTrait(
        CommonStrata.definition,
        "url",
        "test/GeoJSON/bike_racks.geojson"
      );
      item2.setTrait(
        CommonStrata.definition,
        "url",
        "test/WMS/single_metadata_url.xml"
      );
      item3.setTrait(
        CommonStrata.definition,
        "url",
        "test/WMS/single_metadata_url.xml"
      );
    });

    composite.add(CommonStrata.definition, item1);
    composite.add(CommonStrata.definition, item2);

    await composite.loadMapItems();

    expect(composite.mapItems.length).toBe(2);
    composite.add(CommonStrata.definition, item3);
    await composite.loadMapItems();

    expect(composite.mapItems.length).toBe(3);
  });

  it("updates from json, preserving order", function () {
    const json = {
      members: [
        {
          name: "B",
          type: "geojson",
          url: "test/GeoJSON/bike_racks.geojson"
        },
        {
          name: "A",
          type: "wms",
          url: "test/WMS/single_metadata_url.xml"
        }
      ]
    };

    updateModelFromJson(composite, CommonStrata.definition, json);

    expect(composite.memberModels.length).toBe(2);
    expect((composite.memberModels[0] as GeoJsonCatalogItem).name).toBe("B");
    expect((composite.memberModels[1] as WebMapServiceCatalogItem).name).toBe(
      "A"
    );
  });

  it("syncs visibility to its members", function () {
    const item1 = new GeoJsonCatalogItem("item1", terria);
    const item2 = new WebMapServiceCatalogItem("item2", terria);

    runInAction(() => {
      item1.setTrait(
        CommonStrata.definition,
        "url",
        "test/GeoJSON/bike_racks.geojson"
      );
      item2.setTrait(
        CommonStrata.definition,
        "url",
        "test/WMS/single_metadata_url.xml"
      );
    });

    composite.add(CommonStrata.definition, item1);
    composite.add(CommonStrata.definition, item2);

    composite.setTrait(CommonStrata.user, "show", false);

    expect(item1.show).toEqual(false);
    expect(item2.show).toEqual(false);
  });

  describe("export", function () {
    const point = (layer: string, x: number) => ({
      type: "Feature",
      properties: { layer },
      geometry: { type: "Point", coordinates: [x, -33] }
    });
    const boundaries = {
      type: "FeatureCollection",
      features: [point("site", 151), point("lot", 152), point("lot", 153)]
    };

    const wms = {
      id: "wms",
      type: "wms",
      url: "test/WMS/single_metadata_url.xml"
    };

    const geoJson = (id: string, layer?: string) => ({
      id,
      type: "geojson",
      geoJsonData: boundaries,
      ...(layer ? { filterByProperties: { layer } } : {})
    });

    const setMembers = (...members: JsonObject[]) =>
      updateModelFromJson(composite, CommonStrata.definition, { members });

    const exported = async () => {
      const data = await composite.exportData();
      if (data === undefined || typeof data === "string") {
        throw new Error("Expected a file");
      }
      return { name: data.name, json: JSON.parse(await data.file.text()) };
    };

    const page = {
      id: "page-1",
      type: "cog",
      name: "Page 1",
      url: "test/export/page-1.tif",
      show: false
    };
    const pageBytes = new Uint8Array([73, 73, 42, 0, 1, 2, 3]);

    /** Loads the members that hold data, leaving the page image unloaded. */
    const loadData = () =>
      Promise.all(
        composite.memberModels
          .filter((model) => model.type !== "cog")
          .map((model) => (model as GeoJsonCatalogItem).loadMapItems())
      );

    const exportedZip = async () => {
      const data = await composite.exportData();
      if (data === undefined || typeof data === "string") {
        throw new Error("Expected a file");
      }
      const reader = new ZipReader(new BlobReader(data.file));
      const entries = await reader.getEntries();
      const files: Record<string, Uint8Array> = {};
      for (const entry of entries) {
        if (!entry.directory) {
          files[entry.filename] = await entry.getData(new Uint8ArrayWriter());
        }
      }
      await reader.close();
      return { name: data.name, files };
    };

    beforeEach(function () {
      composite.setTrait(CommonStrata.definition, "name", "Extracted plan");
      worker.use(
        http.get(
          "test/export/page-1.tif",
          () => new HttpResponse(pageBytes.slice().buffer)
        )
      );
    });

    it("zips the boundaries with the page images", async function () {
      setMembers(geoJson("site", "site"), geoJson("lot", "lot"), page);
      await loadData();

      expect(composite.canExportData).toBe(true);
      const { name, files } = await exportedZip();
      expect(name).toBe("Extracted plan.zip");
      expect(Object.keys(files)).toEqual([
        "Extracted plan.geojson",
        "Page 1.tif"
      ]);
      const json = JSON.parse(
        new TextDecoder().decode(files["Extracted plan.geojson"])
      );
      expect(json.features.length).toBe(3);
      expect(Array.from(files["Page 1.tif"])).toEqual(Array.from(pageBytes));
    });

    it("zips another exportable member as its own file", async function () {
      setMembers(geoJson("lot", "lot"), {
        id: "table",
        type: "csv",
        name: "Areas",
        csvString: "lat,lon,area\n-33,151,12"
      });
      await loadData();

      const { files } = await exportedZip();
      expect(Object.keys(files)).toEqual([
        "Extracted plan.geojson",
        "Areas.csv"
      ]);
    });

    it("fetches a member's exported link through the proxy", async function () {
      let requested: string | undefined;
      worker.use(
        http.get(/\/proxy\/.*data\.invalid\/areas\.csv$/, ({ request }) => {
          requested = request.url;
          return HttpResponse.text("lat,lon\n-33,151");
        })
      );
      setMembers(geoJson("lot", "lot"), {
        ...geoJson("areas"),
        name: "Areas",
        forceProxy: true
      });
      await loadData();
      spyOn(
        composite.memberModels[1] as GeoJsonCatalogItem,
        "exportData"
      ).and.resolveTo("https://data.invalid/areas.csv");

      const { files } = await exportedZip();
      expect(Object.keys(files)).toEqual([
        "Extracted plan.geojson",
        "Areas.csv"
      ]);
      expect(requested).toContain("/proxy/");
    });

    it("fails naming the member it couldn't download", async function () {
      worker.use(
        http.get(
          "test/export/page-1.tif",
          () => new HttpResponse(null, { status: 500 })
        )
      );
      setMembers(geoJson("site", "site"), page);
      await loadData();
      const translate = spyOn(i18next, "t").and.callThrough();

      const error = await composite.exportData()?.then(
        () => undefined,
        (e: unknown) => e
      );
      expect(error).toEqual(jasmine.any(TerriaError));
      expect((error as TerriaError).message).toBe(
        "models.composite.exportFailedMessage"
      );
      expect(translate).toHaveBeenCalledWith(jasmine.any(Function), {
        name: "Page 1"
      });
    });

    it("can't export before its members load", function () {
      setMembers(geoJson("site", "site"));

      expect(composite.canExportData).toBe(false);
    });

    it("exports every GeoJSON member's features as one feature collection", async function () {
      setMembers(geoJson("site", "site"), geoJson("lot", "lot"));
      await composite.loadMapItems();

      expect(composite.canExportData).toBe(true);
      const { name, json } = await exported();
      expect(name).toBe("Extracted plan.geojson");
      expect(json.type).toBe("FeatureCollection");
      expect(
        json.features.map(
          (feature: { properties: { layer: string } }) =>
            feature.properties.layer
        )
      ).toEqual(["site", "lot", "lot"]);
      expect(json.features[0].properties).toEqual({ layer: "site" });
    });

    it("writes a feature two members share only once", async function () {
      setMembers(geoJson("all"), geoJson("lot", "lot"));
      await composite.loadMapItems();

      const { json } = await exported();
      expect(json.features.length).toBe(3);
    });

    it("leaves out members that can't export", async function () {
      setMembers(geoJson("lot", "lot"), wms);
      await composite.loadMapItems();

      const { json } = await exported();
      expect(json.features.length).toBe(2);
    });

    it("can't export when no member can", async function () {
      setMembers(wms);
      await composite.loadMapItems();

      expect(composite.canExportData).toBe(false);
    });

    it("can't export when export is disabled", async function () {
      setMembers(geoJson("site", "site"));
      composite.setTrait(CommonStrata.definition, "disableExport", true);
      await composite.loadMapItems();

      expect(composite.canExportData).toBe(false);
    });
  });

  // it("concatenates legends", async function() {
  //   await composite
  //     .updateFromJson({
  //       type: "composite",
  //       items: [
  //         {
  //           type: "wms",
  //           legendUrl: "http://not.valid"
  //         },
  //         {
  //           type: "wms",
  //           legendUrl: "http://not.valid.either"
  //         }
  //       ]
  //     });
  //     expect(composite.legendUrls.slice()).toEqual([
  //       new LegendUrl("http://not.valid"),
  //       new LegendUrl("http://not.valid.either")
  //     ]);
  // });
});

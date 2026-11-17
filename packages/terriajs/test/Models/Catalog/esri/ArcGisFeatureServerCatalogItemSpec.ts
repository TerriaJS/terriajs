import i18next from "i18next";
import { autorun, configure, runInAction } from "mobx";
import { http, HttpResponse, passthrough } from "msw";
import { GeomType } from "protomaps-leaflet";
import Color from "terriajs-cesium/Source/Core/Color";
import Request from "terriajs-cesium/Source/Core/Request";
import ProtomapsImageryProvider from "../../../../lib/Map/ImageryProvider/ProtomapsImageryProvider";
import { ProtomapsArcGisPbfSource } from "../../../../lib/Map/Vector/Protomaps/ProtomapsArcGisPbfSource";
import { GEOJSON_SOURCE_LAYER_NAME } from "../../../../lib/Map/Vector/Protomaps/ProtomapsGeojsonSource";
import {
  ImageryParts,
  isDataSource
} from "../../../../lib/ModelMixins/MappableMixin";
import ArcGisFeatureServerCatalogItem from "../../../../lib/Models/Catalog/Esri/ArcGisFeatureServerCatalogItem";
import { convertEsriPointSizeToPixels } from "../../../../lib/Models/Catalog/Esri/esriStyleToTableStyle";
import { ConfigStrata } from "../../../../lib/Models/Config/ConfigStrata";
import CommonStrata from "../../../../lib/Models/Definition/CommonStrata";
import Proj4Definitions from "../../../../lib/Map/Vector/Proj4Definitions";
import createStratumInstance from "../../../../lib/Models/Definition/createStratumInstance";
import Terria from "../../../../lib/Models/Terria";
import TableColumnType from "../../../../lib/Table/TableColumnType";
import TablePointStyleTraits, {
  PointSymbolTraits
} from "../../../../lib/Traits/TraitsClasses/Table/PointStyleTraits";
import TableStyleTraits from "../../../../lib/Traits/TraitsClasses/Table/StyleTraits";
import Rectangle from "terriajs-cesium/Source/Core/Rectangle";
import { worker } from "../../../mocks/browser";

import waterNetwork2Json from "../../../../wwwroot/test/ArcGisFeatureServer/Water_Network/2.json";
import waterNetworkLayerJson from "../../../../wwwroot/test/ArcGisFeatureServer/Water_Network/layer.json";
import parks3Json from "../../../../wwwroot/test/ArcGisFeatureServer/Parks/3.json";
import parksLayerJson from "../../../../wwwroot/test/ArcGisFeatureServer/Parks/layer.json";
import stylesLinesJson from "../../../../wwwroot/test/ArcGisFeatureServer/styles/lines.json";
import stylesLayerJson from "../../../../wwwroot/test/ArcGisFeatureServer/styles/layer.json";
import tiledActVegMapJson from "../../../../wwwroot/test/ArcGisFeatureServer/Tiled/act-veg-map.json";
import waterNetworkMulti2Json from "../../../../wwwroot/test/ArcGisFeatureServer/Water_Network_Multi/2.json";
import waterNetworkMultiLayerJson from "../../../../wwwroot/test/ArcGisFeatureServer/Water_Network_Multi/layer.json";
import waterNetworkMultiLayerBJson from "../../../../wwwroot/test/ArcGisFeatureServer/Water_Network_Multi/layerB.json";
import tilePbfPath from "../../../../wwwroot/test/ArcGisFeatureServer/Tiled/test-tile.pbf";
import featurePickGeojson from "../../../../wwwroot/test/ArcGisFeatureServer/Tiled/feature-pick.geojson" with { type: "json" };

configure({
  enforceActions: "observed",
  computedRequiresReaction: true
});

describe("ArcGisFeatureServerCatalogItem", function () {
  const featureServerUrl =
    "http://example.com/arcgis/rest/services/Water_Network/FeatureServer/2";

  const featureServerUrl2 =
    "http://example.com/arcgis/rest/services/Parks/FeatureServer/3";

  const featureServerUrlStyleLines =
    "http://example.com/arcgis/rest/services/styles/FeatureServer/0";

  const featureServerUrlTiled =
    "http://example.com/arcgis/rest/services/tiled/FeatureServer/0";

  const featureServerUrlMulti =
    "http://example.com/arcgis/rest/services/Water_Network_Multi/FeatureServer/2";

  let terria: Terria;
  let item: ArcGisFeatureServerCatalogItem;

  let multiCallCount: number;
  let tilePbfBuffer: ArrayBuffer;

  beforeAll(async function () {
    worker.use(
      http.get(/\.pbf$/, () => {
        return passthrough();
      })
    );
    const [pbfRes] = await Promise.all([fetch(tilePbfPath)]);
    tilePbfBuffer = await pbfRes.arrayBuffer();
  });

  beforeEach(function () {
    terria = new Terria({
      baseUrl: "./"
    });
    item = new ArcGisFeatureServerCatalogItem("test", terria);

    multiCallCount = 0;

    worker.use(
      // Water_Network FeatureServer - layer query (geojson)
      http.get(
        "http://example.com/arcgis/rest/services/Water_Network/FeatureServer/2/query",
        () => HttpResponse.json(waterNetworkLayerJson)
      ),
      // Water_Network FeatureServer - metadata
      http.get(
        "http://example.com/arcgis/rest/services/Water_Network/FeatureServer/2",
        () => HttpResponse.json(waterNetwork2Json)
      ),

      // Parks FeatureServer - layer query (geojson)
      http.get(
        "http://example.com/arcgis/rest/services/Parks/FeatureServer/3/query",
        () => HttpResponse.json(parksLayerJson)
      ),
      // Parks FeatureServer - metadata
      http.get(
        "http://example.com/arcgis/rest/services/Parks/FeatureServer/3",
        () => HttpResponse.json(parks3Json)
      ),

      // styles FeatureServer - layer query (geojson)
      http.get(
        "http://example.com/arcgis/rest/services/styles/FeatureServer/0/query",
        () => HttpResponse.json(stylesLayerJson)
      ),
      // styles FeatureServer - metadata
      http.get(
        "http://example.com/arcgis/rest/services/styles/FeatureServer/0",
        () => HttpResponse.json(stylesLinesJson)
      ),

      // Tiled FeatureServer - pick feature request (query/query path)
      http.get(
        "http://example.com/arcgis/rest/services/tiled/FeatureServer/0/query/query",
        () => HttpResponse.json(featurePickGeojson)
      ),
      // Tiled FeatureServer - tile request (query path, returns PBF)
      http.get(
        "http://example.com/arcgis/rest/services/tiled/FeatureServer/0/query/",
        () =>
          new HttpResponse(tilePbfBuffer, {
            headers: { "Content-Type": "application/x-protobuf" }
          })
      ),
      // Tiled FeatureServer - metadata
      http.get(
        "http://example.com/arcgis/rest/services/tiled/FeatureServer/0",
        () => HttpResponse.json(tiledActVegMapJson)
      ),

      // Water_Network_Multi FeatureServer - layer query (geojson) - stateful
      http.get(
        "http://example.com/arcgis/rest/services/Water_Network_Multi/FeatureServer/2/query",
        () => {
          multiCallCount++;
          if (multiCallCount > 1) {
            return HttpResponse.json(waterNetworkMultiLayerBJson);
          }
          return HttpResponse.json(waterNetworkMultiLayerJson);
        }
      ),
      // Water_Network_Multi FeatureServer - metadata
      http.get(
        "http://example.com/arcgis/rest/services/Water_Network_Multi/FeatureServer/2",
        () => HttpResponse.json(waterNetworkMulti2Json)
      )
    );
  });

  it("has a type and typeName", function () {
    expect(item.type).toBe("esri-featureServer");
    expect(item.typeName).toBe(
      i18next.t(($) => $.models.arcGisFeatureServerCatalogItem.name)
    );
  });

  it("supports show info", function () {
    expect(item.disableAboutData).toBeFalsy();
  });

  describe("when token is set", function () {
    beforeEach(() => {
      runInAction(() => {
        item.setTrait("definition", "url", featureServerUrl);
        item.setTrait(CommonStrata.definition, "token", "some-token-in-config");
      });
    });

    it("adds the token to metadata request", async function () {
      worker.use(
        http.get(
          "http://example.com/arcgis/rest/services/Water_Network/FeatureServer/2",
          ({ request }) => {
            if (
              new URL(request.url).searchParams.get("token") !==
              "some-token-in-config"
            )
              return HttpResponse.error();
            return HttpResponse.json(waterNetwork2Json);
          }
        )
      );
      await item.loadMapItems();
      expect(item.rectangle).toBeDefined();
    });
  });

  describe("after loading metadata", function () {
    beforeEach(async function () {
      runInAction(() => {
        item.setTrait("definition", "url", featureServerUrl);
      });
      await item.loadMetadata();
    });

    it("defines a rectangle", function () {
      expect(item.rectangle).toBeDefined();
      if (item.rectangle) {
        expect(item.rectangle.west).toEqual(-179.999987937519);
        expect(item.rectangle.south).toEqual(-55.90222504885724);
        expect(item.rectangle.east).toEqual(179.999987937519);
        expect(item.rectangle.north).toEqual(81.29054454173075);
      }
    });

    it("defines min/max scale denominator", function () {
      expect(item.minScaleDenominator).toEqual(0);
      expect(item.maxScaleDenominator).toEqual(0);
    });

    it("supports zooming to extent", function () {
      expect(item.disableZoomTo).toBeFalsy();
    });

    it("defines info", function () {
      const dataDescription = i18next.t(
        ($) => $.models.arcGisMapServerCatalogItem.dataDescription
      );
      const copyrightText = i18next.t(
        ($) => $.models.arcGisMapServerCatalogItem.copyrightText
      );

      expect(item.info.map(({ name }) => name)).toEqual([
        dataDescription,
        copyrightText
      ]);
      expect(item.info.map(({ content }) => content)).toEqual([
        "Water Data",
        "Water Copyright"
      ]);
    });
  });

  it("defines a whole-world rectangle for a Web Mercator extent slightly past the edge of the world", async function () {
    // Eg the NOAA NDFD layers. Projecting the east edge naively wraps it to -179.998°.
    worker.use(
      http.get(featureServerUrlTiled, () =>
        HttpResponse.json({
          ...tiledActVegMapJson,
          extent: {
            xmin: -20037507.0672,
            ymin: 1917132.1743,
            xmax: 20037715.9809,
            ymax: 10107528.6612,
            spatialReference: { wkid: 102100, latestWkid: 3857 }
          }
        })
      )
    );
    runInAction(() => {
      item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
    });
    await item.loadMetadata();

    expect(item.rectangle.west).toBeCloseTo(-180, 4);
    expect(item.rectangle.east).toBeCloseTo(180, 4);
    expect(item.rectangle.south).toBeCloseTo(16.97, 2);
    expect(item.rectangle.north).toBeCloseTo(66.83, 2);
  });

  it("looks up a projection Terria doesn't ship, so the layer still gets a rectangle", async function () {
    // BC Albers, as the British Columbia parks layer reports its extent.
    // Terria has no definition for it, so it has to be asked for.
    const proj4def = "https://proj4.example.com/proj4def/";
    let asked = 0;
    worker.use(
      http.get(featureServerUrlTiled, () =>
        HttpResponse.json({
          ...tiledActVegMapJson,
          extent: {
            xmin: 273366.5335,
            ymin: 366817.7137,
            xmax: 1870586.7612,
            ymax: 1735720.7321,
            spatialReference: { wkid: 102190, latestWkid: 3005 }
          }
        })
      ),
      http.get(`${proj4def}EPSG:3005`, () => {
        asked++;
        return HttpResponse.text(
          "+proj=aea +lat_0=45 +lon_0=-126 +lat_1=50 +lat_2=58.5 +x_0=1000000 +y_0=0 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs"
        );
      })
    );
    runInAction(() => {
      terria.configParameters.update(ConfigStrata.definition, {
        proj4ServiceBaseUrl: proj4def
      });
      item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
    });
    try {
      await item.loadMetadata();

      expect(asked).toBe(1);
      // Over British Columbia, from the box's corners
      expect(item.rectangle.west).toBeCloseTo(-139.06, 2);
      expect(item.rectangle.south).toBeCloseTo(47.67, 2);
      expect(item.rectangle.east).toBeCloseTo(-110.43, 2);
      expect(item.rectangle.north).toBeCloseTo(60.6, 2);
    } finally {
      delete Proj4Definitions["EPSG:3005"];
    }
  });

  describe("after loading metadata - layer with min/max extent", function () {
    beforeEach(async function () {
      runInAction(() => {
        item.setTrait("definition", "url", featureServerUrl2);
      });
      await item.loadMetadata();
    });

    it("defines a rectangle", function () {
      expect(item.rectangle).toBeDefined();
      if (item.rectangle) {
        expect(item.rectangle.west).toEqual(150.01467801477867);
        expect(item.rectangle.south).toEqual(-34.33741590494015);
        expect(item.rectangle.east).toEqual(151.34389995591835);
        expect(item.rectangle.north).toEqual(-32.99606922215397);
      }
    });

    it("defines min/max scale denominator", function () {
      expect(item.minScaleDenominator).toEqual(36111);
      expect(item.maxScaleDenominator).toEqual(18489298);
    });

    it("for tiled services - limits imagery provider using MinMaxLevelMixin", async function () {
      runInAction(() => {
        item.setTrait("definition", "tileRequests", true);
      });

      expect("imageryProvider" in item.mapItems[0]).toBeTruthy();
      if ("imageryProvider" in item.mapItems[0]) {
        const imageryProvider = item.mapItems[0]
          .imageryProvider as ProtomapsImageryProvider;

        expect(
          imageryProvider.source instanceof ProtomapsArcGisPbfSource
        ).toBeTruthy();

        expect(imageryProvider.minimumLevel).toEqual(0);
        expect(imageryProvider.softMinimumLevel).toEqual(5);
        expect(imageryProvider.maximumLevel).toEqual(14);

        // Expect image to be empty
        const test = await imageryProvider.requestImage(0, 0, 0, new Request());
        expect(test.width).toEqual(1);
        expect(test.height).toEqual(1);
      }
    });
  });

  describe("loadMapItems - geojson query", function () {
    it("uses the token in url when loading feature server", async function () {
      runInAction(() => {
        item.setTrait("definition", "url", featureServerUrl);
        item.setTrait(CommonStrata.definition, "maxFeatures", 20);
        item.setTrait(CommonStrata.definition, "tileRequests", false);
        item.setTrait("definition", "token", "some-token-in-config");
      });

      worker.use(
        http.get(
          "http://example.com/arcgis/rest/services/Water_Network/FeatureServer/2/query",
          ({ request }) => {
            if (
              !new URL(request.url).searchParams
                .get("token")
                ?.includes("some-token-in-config")
            )
              return HttpResponse.error();
            return HttpResponse.json(waterNetworkLayerJson);
          }
        )
      );

      await item.loadMapItems();
      expect(item.mapItems.length).toEqual(1);
    });

    it("properly loads a single layer", async function () {
      runInAction(() => {
        item.setTrait(CommonStrata.definition, "url", featureServerUrl);
        item.setTrait(CommonStrata.definition, "maxFeatures", 20);
        item.setTrait(CommonStrata.definition, "tileRequests", false);
      });

      await item.loadMapItems();

      expect(item.mapItems.length).toEqual(1);
      const mapItem = item.mapItems[0];

      expect(isDataSource(mapItem)).toBeTruthy();
      expect(
        isDataSource(mapItem) ? mapItem.entities.values.length : 0
      ).toEqual(13);
    });

    it("properly loads a single layer with multiple requests", async function () {
      runInAction(() => {
        item.setTrait(CommonStrata.definition, "url", featureServerUrlMulti);
        item.setTrait(CommonStrata.definition, "featuresPerRequest", 10);
        item.setTrait(CommonStrata.definition, "tileRequests", false);
      });

      await item.loadMapItems();

      expect(item.mapItems.length).toEqual(1);

      const mapItem = item.mapItems[0];
      expect(isDataSource(mapItem)).toBeTruthy();
      expect(
        isDataSource(mapItem) ? mapItem.entities.values.length : 0
      ).toEqual(13);
    });

    it("converts esri date fields to ISO strings", async function () {
      const layerJson = JSON.parse(JSON.stringify(waterNetworkLayerJson));
      layerJson.features[0].attributes.installdate = 1794873600000;

      worker.use(
        http.get(
          "http://example.com/arcgis/rest/services/Water_Network/FeatureServer/2/query",
          () => HttpResponse.json(layerJson)
        )
      );

      runInAction(() => {
        item.setTrait(CommonStrata.definition, "url", featureServerUrl);
        item.setTrait(CommonStrata.definition, "maxFeatures", 20);
        item.setTrait(CommonStrata.definition, "tileRequests", false);
      });

      await item.loadMapItems();

      const properties = item.readyData?.features[0].properties;
      expect(properties?.installdate).toEqual(
        new Date(1794873600000).toISOString()
      );
      // Null dates are left alone
      expect(properties?.abandate).toBeNull();
    });

    it("detects time settings from timeInfo", async function () {
      const metadataJson = {
        ...waterNetwork2Json,
        timeInfo: {
          startTimeField: "installdate",
          endTimeField: "lastupdate",
          trackIdField: ""
        }
      };
      const layerJson = JSON.parse(JSON.stringify(waterNetworkLayerJson));
      layerJson.features[0].attributes.installdate = 1794873600000;
      layerJson.features[0].attributes.lastupdate = 1794895200000;
      layerJson.features[1].attributes.installdate = 1794895200000;
      layerJson.features[1].attributes.lastupdate = 1794916800000;

      worker.use(
        http.get(
          "http://example.com/arcgis/rest/services/Water_Network/FeatureServer/2/query",
          () => HttpResponse.json(layerJson)
        ),
        http.get(
          "http://example.com/arcgis/rest/services/Water_Network/FeatureServer/2",
          () => HttpResponse.json(metadataJson)
        )
      );

      runInAction(() => {
        item.setTrait(CommonStrata.definition, "url", featureServerUrl);
        item.setTrait(CommonStrata.definition, "maxFeatures", 20);
      });

      await item.loadMapItems();

      const time = item.defaultStyle.time;
      expect(time.timeColumn).toBe("installdate");
      expect(time.endTimeColumn).toBe("lastupdate");
      // Falls back to objectIdField when there is no trackIdField
      expect(time.idColumns).toEqual(["objectid"]);

      expect(item.discreteTimes?.map((t) => t.time)).toEqual([
        new Date(1794873600000).toISOString(),
        new Date(1794895200000).toISOString()
      ]);
      expect(item.disableDateTimeSelector).toBeFalsy();
    });

    it("loads a MapServer layer", async function () {
      worker.use(
        http.get(
          "http://example.com/arcgis/rest/services/Water_Network/MapServer/2/query",
          () => HttpResponse.json(waterNetworkLayerJson)
        ),
        http.get(
          "http://example.com/arcgis/rest/services/Water_Network/MapServer/2",
          () => HttpResponse.json(waterNetwork2Json)
        )
      );

      runInAction(() => {
        item.setTrait(
          CommonStrata.definition,
          "url",
          "http://example.com/arcgis/rest/services/Water_Network/MapServer/2"
        );
        item.setTrait(CommonStrata.definition, "maxFeatures", 20);
        item.setTrait(CommonStrata.definition, "tileRequests", false);
      });

      await item.loadMapItems();

      expect(item.mapItems.length).toEqual(1);
      const mapItem = item.mapItems[0];
      expect(
        isDataSource(mapItem) ? mapItem.entities.values.length : 0
      ).toEqual(13);
    });

    it("uses the OID field as idColumn for MapServer layers", async function () {
      const metadataJson = JSON.parse(JSON.stringify(waterNetwork2Json));
      // MapServer layer metadata has no `objectIdField`
      delete metadataJson.objectIdField;
      metadataJson.timeInfo = {
        startTimeField: "installdate",
        endTimeField: "lastupdate",
        trackIdField: null
      };

      worker.use(
        http.get(
          "http://example.com/arcgis/rest/services/Water_Network/MapServer/2",
          () => HttpResponse.json(metadataJson)
        )
      );

      runInAction(() => {
        item.setTrait(
          CommonStrata.definition,
          "url",
          "http://example.com/arcgis/rest/services/Water_Network/MapServer/2"
        );
      });

      await item.loadMetadata();

      expect(item.objectIdField).toBe("objectid");
      expect(item.defaultStyle.time.idColumns).toEqual(["objectid"]);
    });
  });

  describe("loadMapItems - tiled query", function () {
    describe("time-enabled layer", function () {
      const hour = 3600 * 1000;
      const times = [
        Date.UTC(2021, 1, 1),
        Date.UTC(2021, 1, 1) + 6 * hour,
        Date.UTC(2021, 1, 1) + 12 * hour
      ];
      const iso = (time: number) => new Date(time).toISOString();

      let distinctRequests: number;
      let tileTimes: (string | null)[];
      let pickTimes: (string | null)[];

      const useMetadata = (overrides: object) =>
        worker.use(
          http.get(featureServerUrlTiled, () =>
            HttpResponse.json({
              ...tiledActVegMapJson,
              timeInfo: {
                startTimeField: "date",
                endTimeField: null,
                timeExtent: [times[0], times[2]],
                timeInterval: 6,
                timeIntervalUnits: "esriTimeUnitsHours"
              },
              ...overrides
            })
          )
        );

      const source = () =>
        (item.mapItems[0] as ImageryParts).imageryProvider as unknown as {
          source: ProtomapsArcGisPbfSource;
        };

      beforeEach(function () {
        distinctRequests = 0;
        tileTimes = [];
        pickTimes = [];
        worker.use(
          http.get(`${featureServerUrlTiled}/query`, ({ request }) => {
            const params = new URL(request.url).searchParams;
            if (params.get("returnDistinctValues") !== "true") return;
            distinctRequests++;
            return HttpResponse.json({
              features: times.map((date) => ({ attributes: { date } }))
            });
          }),
          http.get(`${featureServerUrlTiled}/query/query`, ({ request }) => {
            pickTimes.push(new URL(request.url).searchParams.get("time"));
            return HttpResponse.json(featurePickGeojson);
          }),
          http.get(`${featureServerUrlTiled}/query/`, ({ request }) => {
            tileTimes.push(new URL(request.url).searchParams.get("time"));
            return new HttpResponse(tilePbfBuffer, {
              headers: { "Content-Type": "application/x-protobuf" }
            });
          })
        );
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
        });
      });

      it("tiles the layer, with a time step for each distinct start time", async function () {
        useMetadata({});
        await item.loadMapItems();

        expect(item.tileRequests).toBe(true);
        expect(distinctRequests).toBe(1);
        expect(item.discreteTimes?.map((t) => t.time)).toEqual(times.map(iso));
        expect(item.defaultStyle.time.timeColumn).toBe("date");
        // The table is empty when tiling, but the time steps come from the server
        expect(item.disableDateTimeSelector).toBeFalsy();
      });

      it("requests the current time step's tiles and features", async function () {
        useMetadata({});
        runInAction(() => {
          item.setTrait(CommonStrata.user, "currentTime", iso(times[1]));
        });
        await item.loadMapItems();

        await source().source.get({ x: 241014, y: 157088, z: 18 }, 256);
        await source().source.pickFeatures(0, 0, 18, 2.6, -0.58);
        // From just after this step to just before the next
        const stepTime = `${times[1] + 1},${times[2] - 1}`;
        expect(tileTimes).toEqual([stepTime]);
        expect(pickTimes).toEqual([stepTime]);

        // The last step is open-ended
        runInAction(() => {
          item.setTrait(CommonStrata.user, "currentTime", iso(times[2]));
        });
        await source().source.get({ x: 241014, y: 157088, z: 18 }, 256);
        expect(tileTimes[1]).toBe(`${times[2] + 1},null`);
      });

      it("makes time steps from timeExtent and timeInterval if the layer can't return distinct values", async function () {
        useMetadata({
          advancedQueryCapabilities: {
            ...tiledActVegMapJson.advancedQueryCapabilities,
            supportsDistinct: false
          }
        });
        await item.loadMapItems();

        expect(distinctRequests).toBe(0);
        expect(
          item.discreteTimes?.map((t) => new Date(t.time).getTime())
        ).toEqual(times);
      });

      describe("cross-fading between time steps", function () {
        let dispose: () => void;

        const timeOf = (provider: ProtomapsImageryProvider) =>
          (provider.source as any).baseResource.queryParameters.time;

        const imagery = () =>
          item.mapItems.filter(ImageryParts.is).map((parts) => ({
            provider: parts.imageryProvider as ProtomapsImageryProvider,
            alpha: parts.alpha
          }));

        beforeEach(async function () {
          useMetadata({});
          runInAction(() => {
            item.setTrait(CommonStrata.user, "currentTime", iso(times[0]));
            item.setTrait(CommonStrata.user, "isPaused", false);
            item.terria.timelineStack.addToTop(item);
          });
          await item.loadMapItems();
          // Observe mapItems, as the map does
          dispose = autorun(() => item.mapItems);
        });

        afterEach(function () {
          dispose();
        });

        it("pre-renders the next time step while the timeline is playing", function () {
          const [current, next] = imagery();
          expect(imagery().length).toBe(2);
          expect(timeOf(current.provider)).toBe(
            `${times[0] + 1},${times[1] - 1}`
          );
          expect(timeOf(next.provider)).toBe(`${times[1] + 1},${times[2] - 1}`);
          expect(next.alpha).toBe(0);
          expect(next.provider.enablePickFeatures).toBe(false);
          expect(current.provider.enablePickFeatures).toBe(true);
        });

        it("uses the pre-rendered provider when its time step becomes current", function () {
          const next = imagery()[1].provider;

          runInAction(() => {
            item.setTrait(CommonStrata.user, "currentTime", iso(times[1]));
          });

          expect(item.imageryProvider).toBe(next);
          expect(next.enablePickFeatures).toBe(true);
        });

        it("doesn't pre-render while paused", function () {
          runInAction(() => {
            item.setTrait(CommonStrata.user, "isPaused", true);
          });
          expect(imagery().length).toBe(1);
          expect(timeOf(imagery()[0].provider)).toBe(
            `${times[0] + 1},${times[1] - 1}`
          );
        });
      });

      it("makes one tile provider per time step, not per clock tick", async function () {
        useMetadata({});
        runInAction(() => {
          item.setTrait(CommonStrata.user, "currentTime", iso(times[0]));
        });
        await item.loadMapItems();

        const providers = new Set();
        const dispose = autorun(() => {
          providers.add(item.imageryProvider);
        });

        // The clock moves within a time step on every frame while playing
        [1, 2, 3].forEach((minutes) =>
          runInAction(() => {
            item.setTrait(
              CommonStrata.user,
              "currentTime",
              iso(times[0] + minutes * 60000)
            );
          })
        );
        expect(providers.size).toBe(1);

        runInAction(() => {
          item.setTrait(CommonStrata.user, "currentTime", iso(times[1]));
        });
        expect(providers.size).toBe(2);
        dispose();
      });

      it("loads every feature instead if tileRequests is false", async function () {
        useMetadata({});
        runInAction(() => {
          item.setTrait(CommonStrata.user, "tileRequests", false);
        });
        await item.loadMetadata();

        expect(item.tileRequests).toBe(false);
        expect(item.tiledTimeQuery).toBeUndefined();
      });
    });

    it("properly loads a layer", async function () {
      runInAction(() => {
        item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
      });

      await item.loadMapItems();

      expect(item.tileRequests).toBeTruthy();
      expect(item.maxTiledFeatures).toEqual(100000);
      expect(item.featuresPerTileRequest).toEqual(4000);
      expect(item.maxRecordCountFactor).toEqual(1);
      expect(item.supportsQuantization).toEqual(true);
      expect(item.objectIdField).toEqual("OBJECTID");
      expect(item.outFields).toEqual(["OBJECTID", "class"]);

      expect(item.mapItems.length).toEqual(1);
      const mapItem = item.mapItems[0];

      expect("imageryProvider" in mapItem).toBeTruthy();
      if ("imageryProvider" in mapItem) {
        const imageryProvider =
          mapItem.imageryProvider as ProtomapsImageryProvider;

        expect(
          imageryProvider.source instanceof ProtomapsArcGisPbfSource
        ).toBeTruthy();
      }

      expect(item.dataColumnMajor).toEqual([
        ["OBJECTID"],
        ["GlobalID"],
        ["actGUID"],
        ["vegCommunity"],
        ["umcID"],
        ["tecACT"],
        ["tecEPBC"],
        ["tecID"],
        ["actConservationStatus"],
        ["nationalConservationStatus"],
        ["treesp1"],
        ["treesp2"],
        ["treesp3"],
        ["shrubsp1"],
        ["shrubsp2"],
        ["shrubsp3"],
        ["groundsp1"],
        ["groundsp2"],
        ["groundsp3"],
        ["hectares"],
        ["height_mean"],
        ["height_stdev"],
        ["canopyCover"],
        ["underCover"],
        ["structure"],
        ["formation"],
        ["class"],
        ["grassyStructure"],
        ["lastVegCommunity"],
        ["landscape"],
        ["lossReason"],
        ["lossYear"],
        ["Shape__Area"],
        ["Shape__Length"]
      ]);
      expect(item.activeTableStyle.colorColumn?.name).toEqual("class");
      expect(item.activeTableStyle.colorColumn?.type).toEqual(
        TableColumnType.text
      );
      expect(item.activeTableStyle.tableColorMap.type).toEqual("enum");
    });

    it("shows one legend item for each unique value, titled with its label", async function () {
      const renderer = tiledActVegMapJson.drawingInfo.renderer;
      const uniqueValueInfos = renderer.uniqueValueInfos
        .slice(0, 3)
        .map((info, i) => ({ ...info, label: `Category ${i}` }));
      worker.use(
        http.get(featureServerUrlTiled, () =>
          HttpResponse.json({
            ...tiledActVegMapJson,
            drawingInfo: {
              ...tiledActVegMapJson.drawingInfo,
              renderer: { ...renderer, uniqueValueInfos }
            }
          })
        )
      );
      runInAction(() => {
        item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
      });
      await item.loadMapItems();

      // The fill colour and outline of each value are in the same item
      const items = item.legends[0].items;
      expect(items.map((legendItem) => legendItem.title)).toEqual([
        "Category 0",
        "Category 1",
        "Category 2"
      ]);
      items.forEach((legendItem) => {
        expect(legendItem.color).toBeDefined();
        expect(legendItem.outlineColor).toBeDefined();
      });
    });

    describe("ProtomapsImageryProvider - ArcGisPbfSource", function () {
      it("fetch tile - with single request", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
        });

        await item.loadMapItems();

        const mapItem = item.mapItems[0];

        expect("imageryProvider" in mapItem).toBeTruthy();
        if ("imageryProvider" in mapItem) {
          const imageryProvider =
            mapItem.imageryProvider as ProtomapsImageryProvider;

          expect(
            imageryProvider.source instanceof ProtomapsArcGisPbfSource
          ).toBeTruthy();

          const source = imageryProvider.source as ProtomapsArcGisPbfSource;

          // Fetch a tile - this tile will return a single polygon
          const tileFeatures = await source.get(
            { x: 241014, y: 157088, z: 18 },
            256
          );

          const features = tileFeatures.get(GEOJSON_SOURCE_LAYER_NAME);

          expect(features?.length).toEqual(1);
          expect(features?.[0].props.OBJECTID).toEqual(1003937);
          expect(features?.[0].geomType).toEqual(GeomType.Polygon);
        }
      });

      it("fetch tile - sends the JSON query parameters with encoded braces", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
        });

        const requestUrls: string[] = [];
        worker.use(
          http.get(
            "http://example.com/arcgis/rest/services/tiled/FeatureServer/0/query/",
            ({ request }) => {
              requestUrls.push(request.url);
              return new HttpResponse(tilePbfBuffer, {
                headers: { "Content-Type": "application/x-protobuf" }
              });
            }
          )
        );

        await item.loadMapItems();

        const mapItem = item.mapItems[0];
        expect("imageryProvider" in mapItem).toBeTruthy();
        if ("imageryProvider" in mapItem) {
          const source = (mapItem.imageryProvider as ProtomapsImageryProvider)
            .source as ProtomapsArcGisPbfSource;

          await source.get({ x: 241014, y: 157088, z: 18 }, 256);
        }

        expect(requestUrls.length).toBeGreaterThan(0);
        // Some servers answer 400 to raw braces in the query string
        expect(requestUrls[0]).not.toContain("{");
        expect(requestUrls[0]).not.toContain("}");
        const geometry = new URL(requestUrls[0]).searchParams.get("geometry");
        expect(JSON.parse(geometry ?? "null").xmin).toEqual(
          jasmine.any(Number)
        );
      });

      it("fetch tile - with token", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
          item.setTrait(
            CommonStrata.definition,
            "token",
            "some-token-in-config"
          );
        });

        worker.use(
          http.get(
            "http://example.com/arcgis/rest/services/tiled/FeatureServer/0/query/",
            ({ request }) => {
              if (
                !new URL(request.url).searchParams
                  .get("token")
                  ?.includes("some-token-in-config")
              )
                return HttpResponse.error();
              return new HttpResponse(tilePbfBuffer, {
                headers: { "Content-Type": "application/x-protobuf" }
              });
            }
          )
        );

        await item.loadMapItems();

        const mapItem = item.mapItems[0];

        expect("imageryProvider" in mapItem).toBeTruthy();
        if ("imageryProvider" in mapItem) {
          const imageryProvider =
            mapItem.imageryProvider as ProtomapsImageryProvider;

          const source = imageryProvider.source as ProtomapsArcGisPbfSource;

          // Fetch a tile - this tile will return a single polygon
          const tileFeatures = await source.get(
            { x: 241014, y: 157088, z: 18 },
            256
          );

          const features = tileFeatures.get(GEOJSON_SOURCE_LAYER_NAME);
          expect(features?.length).toEqual(1);
        }
      });

      it("fetch tile - with multiple requests", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
          // set feature per tile request to 1 - this will trigger a second request
          // Due to how requests are mocked, still will load the same tile twice - so we will get 2 identical features
          item.setTrait(CommonStrata.definition, "featuresPerTileRequest", 1);
          item.setTrait(CommonStrata.definition, "maxTiledFeatures", 2);
        });

        let tileRequestCount = 0;
        worker.use(
          http.get(
            "http://example.com/arcgis/rest/services/tiled/FeatureServer/0/query/",
            ({ request }) => {
              const params = new URL(request.url).searchParams;
              const expectedOffset = String(tileRequestCount);
              tileRequestCount++;
              if (params.get("resultOffset") !== expectedOffset)
                return HttpResponse.error();
              if (params.get("resultRecordCount") !== "1")
                return HttpResponse.error();
              return new HttpResponse(tilePbfBuffer, {
                headers: { "Content-Type": "application/x-protobuf" }
              });
            }
          )
        );

        await item.loadMapItems();

        const mapItem = item.mapItems[0];

        expect("imageryProvider" in mapItem).toBeTruthy();
        if ("imageryProvider" in mapItem) {
          const imageryProvider =
            mapItem.imageryProvider as ProtomapsImageryProvider;

          expect(
            imageryProvider.source instanceof ProtomapsArcGisPbfSource
          ).toBeTruthy();

          const source = imageryProvider.source as ProtomapsArcGisPbfSource;

          // Fetch a tile - this tile will return a single polygon
          const tileFeatures = await source.get(
            { x: 241014, y: 157088, z: 18 },
            256
          );

          const features = tileFeatures.get(GEOJSON_SOURCE_LAYER_NAME);

          expect(features?.length).toEqual(2);
          expect(features?.[0].props.OBJECTID).toEqual(1003937);
          expect(features?.[0].geomType).toEqual(GeomType.Polygon);

          expect(features?.[1].props.OBJECTID).toEqual(1003937);
          expect(features?.[1].geomType).toEqual(GeomType.Polygon);
        }
      });

      it("pick feature - sends the JSON geometry with encoded braces", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
        });

        const requestUrls: string[] = [];
        worker.use(
          http.get(
            "http://example.com/arcgis/rest/services/tiled/FeatureServer/0/query/query",
            ({ request }) => {
              requestUrls.push(request.url);
              return HttpResponse.json(featurePickGeojson);
            }
          )
        );

        await item.loadMapItems();

        const mapItem = item.mapItems[0];
        expect("imageryProvider" in mapItem).toBeTruthy();
        if ("imageryProvider" in mapItem) {
          const source = (mapItem.imageryProvider as ProtomapsImageryProvider)
            .source as ProtomapsArcGisPbfSource;

          const pickedFeatures = await source.pickFeatures(
            0,
            0,
            18,
            2.635084429672604,
            -0.5866868013895533
          );
          expect(pickedFeatures?.length).toEqual(1);
        }

        expect(requestUrls.length).toEqual(1);
        expect(requestUrls[0]).not.toContain("{");
        expect(requestUrls[0]).not.toContain("}");
        const geometry = new URL(requestUrls[0]).searchParams.get("geometry");
        expect(JSON.parse(geometry ?? "null").spatialReference.wkid).toEqual(
          4326
        );
      });

      it("pick feature", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
        });

        await item.loadMapItems();

        expect(item.allowFeaturePicking).toBeTruthy();

        const mapItem = item.mapItems[0];

        expect("imageryProvider" in mapItem).toBeTruthy();
        if ("imageryProvider" in mapItem) {
          const imageryProvider =
            mapItem.imageryProvider as ProtomapsImageryProvider;

          expect(
            imageryProvider.source instanceof ProtomapsArcGisPbfSource
          ).toBeTruthy();

          const source = imageryProvider.source as ProtomapsArcGisPbfSource;

          // Fetch a tile - this tile will return a single polygon
          const pickedFeatures = await source.pickFeatures(
            0,
            0,
            18,
            2.635084429672604,
            -0.5866868013895533
          );

          expect(pickedFeatures?.length).toEqual(1);

          const feature = pickedFeatures?.[0];
          expect(feature.description?.startsWith("<table")).toBeTruthy();
          expect(feature.properties?.OBJECTID).toEqual(994364);
          expect(feature.properties.shapeuuid).toEqual(
            "0c28d4c1-5b56-3698-8a39-c7b02b238a55"
          );
        }
      });

      it("pick feature - with token", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
          item.setTrait(
            CommonStrata.definition,
            "token",
            "some-token-in-config"
          );
        });

        worker.use(
          http.get(
            "http://example.com/arcgis/rest/services/tiled/FeatureServer/0/query/query",
            ({ request }) => {
              if (
                !new URL(request.url).searchParams
                  .get("token")
                  ?.includes("some-token-in-config")
              )
                return HttpResponse.error();
              return HttpResponse.json(featurePickGeojson);
            }
          )
        );

        await item.loadMapItems();

        expect(item.allowFeaturePicking).toBeTruthy();

        const mapItem = item.mapItems[0];

        expect("imageryProvider" in mapItem).toBeTruthy();
        if ("imageryProvider" in mapItem) {
          const imageryProvider =
            mapItem.imageryProvider as ProtomapsImageryProvider;

          const source = imageryProvider.source as ProtomapsArcGisPbfSource;

          const pickedFeatures = await source.pickFeatures(
            0,
            0,
            18,
            2.635084429672604,
            -0.5866868013895533
          );

          expect(pickedFeatures?.length).toEqual(1);
        }
      });

      it("allowFeaturePicking=false", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
          item.setTrait(CommonStrata.definition, "allowFeaturePicking", false);
        });

        await item.loadMapItems();

        expect(item.allowFeaturePicking).toEqual(false);

        const mapItem = item.mapItems[0];

        expect("imageryProvider" in mapItem).toBeTruthy();
        if ("imageryProvider" in mapItem) {
          const imageryProvider =
            mapItem.imageryProvider as ProtomapsImageryProvider;

          expect(
            imageryProvider.source instanceof ProtomapsArcGisPbfSource
          ).toBeTruthy();

          const source = imageryProvider.source as ProtomapsArcGisPbfSource;

          const pickedFeatures = await source.pickFeatures(
            0,
            0,
            18,
            2.635084429672604,
            -0.5866868013895533
          );

          expect(pickedFeatures?.length).toEqual(0);
        }
      });

      it("sets parameters correctly", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
          item.setTrait(CommonStrata.definition, "supportsQuantization", false);
          item.setTrait(CommonStrata.definition, "maxRecordCountFactor", 2);
          item.setTrait(CommonStrata.definition, "outFields", ["testOutField"]);
          item.setTrait(
            CommonStrata.definition,
            "objectIdField",
            "testObjectId"
          );
        });

        worker.use(
          http.get(
            "http://example.com/arcgis/rest/services/tiled/FeatureServer/0/query/",
            ({ request }) => {
              const params = new URL(request.url).searchParams;
              if (params.get("outFields") !== "testObjectId,testOutField")
                return HttpResponse.error();
              if (params.get("maxRecordCountFactor") !== "2")
                return HttpResponse.error();
              if (params.has("quantizationParameters"))
                return HttpResponse.error();
              return new HttpResponse(tilePbfBuffer, {
                headers: { "Content-Type": "application/x-protobuf" }
              });
            }
          )
        );

        await item.loadMapItems();

        const mapItem = item.mapItems[0];

        expect("imageryProvider" in mapItem).toBeTruthy();
        if ("imageryProvider" in mapItem) {
          const imageryProvider =
            mapItem.imageryProvider as ProtomapsImageryProvider;

          expect(
            imageryProvider.source instanceof ProtomapsArcGisPbfSource
          ).toBeTruthy();

          const source = imageryProvider.source as ProtomapsArcGisPbfSource;

          // Fetch a tile - validates params in handler
          const tileFeatures = await source.get(
            { x: 241014, y: 157088, z: 18 },
            256
          );

          const features = tileFeatures.get(GEOJSON_SOURCE_LAYER_NAME);
          expect(features?.length).toEqual(1);
        }
      });

      it("disables tiling if unsupported styles are used", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
        });

        await item.loadMapItems();

        expect(item.tileRequests).toEqual(true);

        runInAction(() => {
          item.setTrait(CommonStrata.definition, "styles", [
            createStratumInstance(TableStyleTraits, {
              point: createStratumInstance(TablePointStyleTraits, {
                null: createStratumInstance(PointSymbolTraits, {
                  marker: "custom"
                })
              })
            })
          ]);
        });

        expect(item.tileRequests).toEqual(false);
      });

      it("disables tiling if forceCesiumPrimitives is true", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
        });

        await item.loadMapItems();

        expect(item.tileRequests).toEqual(true);

        runInAction(() => {
          item.setTrait(CommonStrata.definition, "forceCesiumPrimitives", true);
        });

        expect(item.tileRequests).toEqual(false);
      });
    });

    describe("clipToRectangle", function () {
      it("when true sets the clipping rectangle for the imagery part", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
        });
        expect(item.clipToRectangle).toBe(true);
        await item.loadMapItems();
        const imageryParts = item.mapItems[0] as ImageryParts;
        expect(imageryParts.clippingRectangle).toBeDefined();
        expect(
          Rectangle.equals(imageryParts.clippingRectangle, item.cesiumRectangle)
        ).toBe(true);
      });

      it("when false does not set the clipping rectangle for the imagery part", async function () {
        runInAction(() => {
          item.setTrait(CommonStrata.definition, "url", featureServerUrlTiled);
          item.setTrait(CommonStrata.definition, "clipToRectangle", false);
        });
        await item.loadMapItems();
        const imageryParts = item.mapItems[0] as ImageryParts;
        expect(imageryParts.clippingRectangle).toBeUndefined();
      });
    });
  });

  describe("updateEntityWithEsriStyle", function () {
    it("correctly uses symbol.outline.color to style polyline.", async function () {
      runInAction(() => {
        item.setTrait(CommonStrata.definition, "url", featureServerUrl2);
        item.setTrait(CommonStrata.definition, "maxFeatures", 20);
      });

      await item.loadMetadata();
      await item.loadMapItems();

      const outlineWidth = convertEsriPointSizeToPixels(1);
      const fillColor = Color.fromBytes(215, 203, 247, 255).toCssColorString();
      const outlineColor = Color.fromBytes(
        110,
        110,
        110,
        255
      ).toCssColorString();

      expect(item.activeTableStyle.outlineStyleMap.traitValues.null.color).toBe(
        outlineColor
      );
      expect(item.activeTableStyle.outlineStyleMap.traitValues.null.width).toBe(
        outlineWidth
      );
      expect(item.activeTableStyle.colorTraits.nullColor).toBe(fillColor);
    });
  });

  describe("esriSLS", function () {
    it("properly loads features", async function () {
      runInAction(() => {
        item.setTrait(
          CommonStrata.definition,
          "url",
          featureServerUrlStyleLines
        );
        item.setTrait(CommonStrata.definition, "maxFeatures", 20);
        item.setTrait(CommonStrata.definition, "tileRequests", false);
      });
      await item.loadMapItems();

      expect(item.mapItems.length).toEqual(1);
      const dataSource = item.mapItems[0];
      expect(
        !isDataSource(dataSource) && dataSource.imageryProvider
      ).toBeTruthy();
      expect(item.featureCounts.line).toEqual(13);
    });

    it("properly styles features", async function () {
      runInAction(() => {
        item.setTrait(
          CommonStrata.definition,
          "url",
          featureServerUrlStyleLines
        );
        item.setTrait(CommonStrata.definition, "maxFeatures", 20);
      });
      await item.loadMapItems();

      expect(item.mapItems).toBeDefined();
      expect(item.mapItems.length).toEqual(1);

      const tableStyle = item.activeTableStyle;
      expect(tableStyle.colorColumn?.name).toBe("id1");
      expect(tableStyle.colorTraits.nullColor).toBe("rgb(252,146,31)");
      expect(
        tableStyle.colorTraits.enumColors.map((col) => ({
          value: col.value,
          color: col.color
        }))
      ).toEqual([
        {
          value: "1",
          color: "rgb(237,81,81)"
        },
        {
          value: "2",
          color: "rgb(20,158,206)"
        },
        {
          value: "3",
          color: "rgb(167,198,54)"
        },
        {
          value: "4",
          color: "rgb(158,85,156)"
        },
        {
          value: "5",
          color: "rgb(252,146,31)"
        },
        {
          value: "6",
          color: "rgb(255,222,62)"
        },
        {
          value: "7",
          color: "rgb(247,137,216)"
        },
        {
          value: "8",
          color: "rgb(183,129,74)"
        },
        {
          value: "9",
          color: "rgb(60,175,153)"
        },
        {
          value: "10",
          color: "rgb(107,107,214)"
        },
        {
          value: "11",
          color: "rgb(181,71,121)"
        },
        {
          value: "12",
          color: "#ffffff"
        }
      ]);

      expect(tableStyle.pointStyleMap.column?.name).toBe("id1");

      expect(tableStyle.pointStyleMap.traitValues.null).toEqual({
        marker: "point",
        pixelOffset: [0, 0],
        width: 6,
        height: 16,
        rotation: 0,
        scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
      });

      expect(tableStyle.pointStyleMap.traitValues.enum).toEqual([
        {
          legendTitle: "1",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "1",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "2",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "2",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "3",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "3",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "4",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "4",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "5",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "5",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "6",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "6",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "7",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "7",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "8",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "8",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "9",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "9",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "10",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "10",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "11",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "11",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        },
        {
          legendTitle: "12",
          marker: "point",
          pixelOffset: [0, 0],
          width: 2,
          height: 16,
          value: "12",
          rotation: 0,
          scaleByDistance: { near: 0, nearValue: 1, far: 1, farValue: 1 }
        }
      ]);

      expect(tableStyle.outlineStyleMap.column?.name).toBe("id1");

      expect(tableStyle.outlineStyleMap.traitValues.null).toEqual({
        color: "rgb(252,146,31)",
        dash: [6, 6],
        width: 6
      });

      expect(tableStyle.outlineStyleMap.traitValues.enum).toEqual([
        {
          color: "rgb(237,81,81)",
          dash: [],
          legendTitle: "1",
          width: 2,
          value: "1"
        },
        {
          color: "rgb(20,158,206)",
          dash: [1, 3],
          legendTitle: "2",
          width: 2,
          value: "2"
        },
        {
          color: "rgb(167,198,54)",
          dash: [6, 6],
          legendTitle: "3",
          width: 2,
          value: "3"
        },
        {
          color: "rgb(158,85,156)",
          dash: [4, 3, 1, 3],
          legendTitle: "4",
          width: 2,
          value: "4"
        },
        {
          color: "rgb(252,146,31)",
          dash: [8, 3, 1, 3, 1, 3],
          legendTitle: "5",
          width: 2,
          value: "5"
        },
        {
          color: "rgb(255,222,62)",
          dash: [8, 3],
          legendTitle: "6",
          width: 2,
          value: "6"
        },
        {
          color: "rgb(247,137,216)",
          dash: [8, 3, 1, 3],
          legendTitle: "7",
          width: 2,
          value: "7"
        },
        {
          color: "rgb(183,129,74)",
          dash: [4, 1],
          legendTitle: "8",
          width: 2,
          value: "8"
        },
        {
          color: "rgb(60,175,153)",
          dash: [1, 1],
          legendTitle: "9",
          width: 2,
          value: "9"
        },
        {
          color: "rgb(107,107,214)",
          dash: [4, 1, 1, 1],
          legendTitle: "10",
          width: 2,
          value: "10"
        },
        {
          color: "rgb(181,71,121)",
          dash: [4, 1, 1, 1, 1, 1],
          legendTitle: "11",
          width: 2,
          value: "11"
        },
        {
          dash: [],
          legendTitle: "12",
          width: 2,
          value: "12"
        }
      ]);
    });
  });
});

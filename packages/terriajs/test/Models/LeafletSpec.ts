import L from "leaflet";
import { action, computed, observable, runInAction, when } from "mobx";
import Cartesian3 from "terriajs-cesium/Source/Core/Cartesian3";
import CesiumMath from "terriajs-cesium/Source/Core/Math";
import Rectangle from "terriajs-cesium/Source/Core/Rectangle";
import UrlTemplateImageryProvider from "terriajs-cesium/Source/Scene/UrlTemplateImageryProvider";
import runLater from "../../lib/Core/runLater";
import ImageryProviderLeafletTileLayer from "../../lib/Map/Leaflet/ImageryProviderLeafletTileLayer";
import MappableMixin, {
  ImageryParts
} from "../../lib/ModelMixins/MappableMixin";
import CameraView from "../../lib/Models/CameraView";
import UrlTemplateImageryCatalogItem from "../../lib/Models/Catalog/CatalogItems/UrlTemplateImageryCatalogItem";
import { createTerriaConfig } from "../../lib/Models/Config/TerriaConfig";
import WebMapServiceCatalogItem from "../../lib/Models/Catalog/Ows/WebMapServiceCatalogItem";
import CommonStrata from "../../lib/Models/Definition/CommonStrata";
import createStratumInstance from "../../lib/Models/Definition/createStratumInstance";
import Leaflet from "../../lib/Models/Leaflet";
import MapInteractionMode, {
  PickEventProps
} from "../../lib/Models/MapInteractionMode";
import Terria from "../../lib/Models/Terria";
import ViewerMode from "../../lib/Models/ViewerMode";
import { RectangleTraits } from "../../lib/Traits/TraitsClasses/MappableTraits";
import TerriaViewer from "../../lib/ViewModels/TerriaViewer";

describe("Leaflet Model", function () {
  let terria: Terria;
  let terriaViewer: TerriaViewer;
  let container: HTMLElement;
  let leaflet: Leaflet;
  // let layers: [L.Layer];
  let layers: any[];
  let terriaProgressEvt: jasmine.Spy;
  const viewerItems = observable.box<MappableMixin.Instance[]>([]);

  beforeEach(function () {
    runInAction(() => viewerItems.set([]));
    terria = new Terria({
      baseUrl: "./"
    });
    terriaViewer = new TerriaViewer(
      terria,
      computed(() => viewerItems.get())
    );
    container = document.createElement("div");
    container.id = "container";
    document.body.appendChild(container);

    terriaProgressEvt = spyOn(terria.tileLoadProgressEvent, "raiseEvent");

    leaflet = new Leaflet(terriaViewer, container);
    // A data: URL never reaches the MSW service worker, so tiles still loading
    // after a spec ends can't fail a later spec as an unhandled request.
    const url = L.Util.emptyImageUrl;
    layers = [
      new L.TileLayer(url),
      new L.TileLayer(url),
      // Make sure there's a non-tile layer in there to make sure we're able to handle those.
      new L.ImageOverlay(url, L.latLngBounds([1, 1], [3, 3]))
    ];

    layers.forEach(function (layer) {
      leaflet.map.addLayer(layer);
    });
  });

  afterEach(function () {
    // TODO: calling destroy on our mobx leaflet model results in a tile error
    try {
      leaflet.destroy();
    } catch {}
    document.body.removeChild(container);
  });

  describe("creditLogo", function () {
    it("is Leaflet's attribution prefix", function () {
      expect(leaflet.creditLogo).toContain("Leaflet");
    });

    it("is the map's own prefix, from its config", function () {
      const ownTerria = new Terria({
        baseUrl: "./",
        config: createTerriaConfig(undefined, {
          leafletAttributionPrefix: "Our map"
        })
      });
      const ownContainer = document.createElement("div");
      document.body.appendChild(ownContainer);
      const own = new Leaflet(
        new TerriaViewer(
          ownTerria,
          computed(() => [])
        ),
        ownContainer
      );

      expect(own.creditLogo).toBe("Our map");

      try {
        own.destroy();
      } catch {}
      document.body.removeChild(ownContainer);
    });
  });

  describe("zoomIn and zoomOut", function () {
    it("zoom the map in one level", function () {
      const zoomIn = spyOn(leaflet.map, "zoomIn");
      leaflet.zoomIn();
      expect(zoomIn).toHaveBeenCalledWith(1);
    });

    it("zoom the map out one level", function () {
      const zoomOut = spyOn(leaflet.map, "zoomOut");
      leaflet.zoomOut();
      expect(zoomOut).toHaveBeenCalledWith(1);
    });
  });

  function initLeaflet() {}

  describe("should trigger a tileLoadProgressEvent", function () {
    ["tileloadstart", "tileload", "load"].forEach(function (event) {
      it("on " + event, function () {
        initLeaflet();

        layers[0].fire(event);

        expect(terriaProgressEvt).toHaveBeenCalled();
      });
    });
  });

  it("should be able to reference its container", function () {
    initLeaflet();

    expect(leaflet.getContainer()).toBe(container);
  });

  it("should trigger a tileLoadProgressEvent with the total number of tiles to be loaded for all layers", function () {
    initLeaflet();
    layers[0]._tiles = {
      1: { loaded: undefined },
      2: { loaded: undefined },
      a: { loaded: +new Date() }, // This is how Leaflet marks loaded tiles
      b: { loaded: undefined }
    };
    layers[1]._tiles = {
      3: { loaded: +new Date() },
      4: { loaded: undefined },
      c: { loaded: +new Date() },
      d: { loaded: undefined }
    };

    layers[1].fire("tileload");

    expect(terriaProgressEvt).toHaveBeenCalledWith(5, 5);
  });

  describe("should change the max", function () {
    it("to whatever the highest count of loading tiles so far was", function () {
      initLeaflet();

      changeTileLoadingCount(3);
      changeTileLoadingCount(6);
      changeTileLoadingCount(8);
      changeTileLoadingCount(2);

      expect(terriaProgressEvt.calls.mostRecent().args).toEqual([2, 8]);
    });

    it("to 0 when loading tile count reaches 0", function () {
      initLeaflet();

      changeTileLoadingCount(3);
      changeTileLoadingCount(6);
      changeTileLoadingCount(8);
      changeTileLoadingCount(0);

      expect(terriaProgressEvt.calls.mostRecent().args).toEqual([0, 0]);

      changeTileLoadingCount(3);

      expect(terriaProgressEvt.calls.mostRecent().args).toEqual([3, 3]);
    });

    function changeTileLoadingCount(count: number) {
      const tiles: any = {};
      // Add loading tiles
      for (let i = 0; i < count; i++) {
        tiles["tile " + i] = { loaded: undefined };
      }
      layers[0]._tiles = tiles;
      layers[1]._tiles = {};
      layers[0].fire("tileload");
    }
  });

  describe("zoomTo", function () {
    describe("if the target is a TimeVarying item", function () {
      it("sets the target item as the timeline source", async function () {
        const targetItem = new WebMapServiceCatalogItem("test", terria);
        targetItem.setTrait(
          CommonStrata.user,
          "rectangle",
          createStratumInstance(RectangleTraits, {
            east: 0,
            west: 0,
            north: 0,
            south: 0
          })
        );
        spyOn(terria.timelineStack, "promoteToTop");
        await leaflet.zoomTo(targetItem, 0);
        expect(terria.timelineStack.promoteToTop).toHaveBeenCalledWith(
          targetItem
        );
      });
    });
  });

  describe("mouseCoords", function () {
    beforeEach(
      action(async function () {
        const container = document.createElement("div");
        document.body.appendChild(container);
        terria.mainViewer.attach(container);
        terria.mainViewer.viewerMode = ViewerMode.Leaflet;
        await when(() => terria.leaflet !== undefined);
      })
    );

    it("correctly updates mouse coordinates on mouse move", function () {
      const leaflet = terria.leaflet!;
      expect(leaflet.mouseCoords.cartographic).toBeUndefined();
      // A minimal stub event to get the test working
      const stubMouseMoveEvent = {
        originalEvent: new MouseEvent("mousemove", { clientX: 10, clientY: 10 })
      };
      leaflet.map.fireEvent("mousemove", stubMouseMoveEvent);
      expect(leaflet.mouseCoords.cartographic).toBeDefined();
      const { longitude, latitude, height } = leaflet.mouseCoords.cartographic!;
      expect(longitude).not.toBeNaN();
      expect(latitude).not.toBeNaN();
      expect(height).toBe(0);
    });
  });

  describe("pickEvent", function () {
    const latlng = L.latLng(-28.5, 135);
    let mapInteractionMode: MapInteractionMode;
    let pickListener: jasmine.Spy<(props: PickEventProps) => void>;

    beforeEach(function () {
      mapInteractionMode = new MapInteractionMode({ message: "Click the map" });
      pickListener = jasmine.createSpy("pickEventListener");
      mapInteractionMode.pickEvent.addEventListener(pickListener);
    });

    // Leaflet finalises the picked position in a `runLater`, because vector
    // and map click events can arrive in any order.
    const pickingFinished = () => runLater(() => undefined);

    it("is raised with the clicked position when an interaction mode is active", async function () {
      runInAction(() =>
        terria.mapInteractionModeStack.push(mapInteractionMode)
      );

      leaflet.map.fireEvent("click", { latlng });
      await pickingFinished();

      expect(pickListener).toHaveBeenCalledTimes(1);
      const { globePosition } = pickListener.calls.mostRecent().args[0];
      expect(
        Cartesian3.equalsEpsilon(
          globePosition!,
          Cartesian3.fromDegrees(latlng.lng, latlng.lat, 0),
          CesiumMath.EPSILON7
        )
      ).toBe(true);
      expect(mapInteractionMode.pickedFeatures?.pickPosition).toEqual(
        globePosition
      );
    });

    it("is not raised when the interaction mode is no longer active", async function () {
      leaflet.map.fireEvent("click", { latlng });
      await pickingFinished();

      expect(pickListener).not.toHaveBeenCalled();
      expect(terria.pickedFeatures).toBeDefined();
    });
  });

  describe("getCurrentCameraView", function () {
    const rectangleDegrees = ({ west, south, east, north }: Rectangle) => ({
      west: CesiumMath.toDegrees(west),
      south: CesiumMath.toDegrees(south),
      east: CesiumMath.toDegrees(east),
      north: CesiumMath.toDegrees(north)
    });

    describe("when initial camera view is set", function () {
      const viewRectangle = {
        west: 119.04785,
        south: -33.6512,
        east: 156.31347,
        north: -22.83694
      };

      beforeEach(function () {
        const initialView = CameraView.fromJson(viewRectangle);
        leaflet.setInitialView(initialView);
      });

      it("returns the initial view", function () {
        const r = rectangleDegrees(leaflet.getCurrentCameraView().rectangle);
        expect(r.west).toBe(viewRectangle.west);
        expect(r.south).toBe(viewRectangle.south);
        expect(r.east).toBe(viewRectangle.east);
        expect(r.north).toBe(viewRectangle.north);
      });

      it("returns a new view if the camera view changes", async function () {
        await leaflet.doZoomTo(
          Rectangle.fromDegrees(107.53236, -17.32317, 151.45236, 6.61319)
        );
        const view = leaflet.getCurrentCameraView();
        const rectangle = rectangleDegrees(view.rectangle);
        expect(rectangle.west).not.toBe(119.04785);
        expect(rectangle.south).not.toBe(-33.6512);
        expect(rectangle.east).not.toBe(156.31347);
        expect(rectangle.north).not.toBe(-22.83694);
      });
    });
  });

  describe("imagery opacity", function () {
    function makeItem(id: string, opacity: number) {
      const item = new UrlTemplateImageryCatalogItem(id, terria);
      item.setTrait(CommonStrata.user, "url", L.Util.emptyImageUrl);
      item.setTrait(CommonStrata.user, "opacity", opacity);
      return item;
    }

    function layerOpacity(item: UrlTemplateImageryCatalogItem) {
      let opacity: number | undefined;
      leaflet.map.eachLayer((layer) => {
        if (
          layer instanceof ImageryProviderLeafletTileLayer &&
          layer.imageryProvider === item.imageryProvider
        ) {
          opacity = layer.options.opacity;
        }
      });
      return opacity;
    }

    it("draws the basemap solid and leaves other layers' opacity alone", async function () {
      const baseMap = makeItem("test-basemap", 0.3);
      const overlay = makeItem("test-overlay", 0.5);
      await terriaViewer.setBaseMap(baseMap);
      runInAction(() => viewerItems.set([overlay]));

      expect(layerOpacity(baseMap)).toBe(1);
      expect(layerOpacity(overlay)).toBe(0.5);
    });

    it("updates a layer's opacity without syncing all the imagery again", function () {
      // A cross-fade changes the alpha of an item's ImageryParts every frame (this item's
      // own mapItems are plain objects, so give it ImageryParts like a cross-fading item's)
      const overlay = makeItem("test-overlay", 0.5);
      const parts = new ImageryParts({
        imageryProvider: new UrlTemplateImageryProvider({
          url: L.Util.emptyImageUrl
        }),
        alpha: 0.5
      });
      Object.defineProperty(overlay, "mapItems", { get: () => [parts] });
      runInAction(() => viewerItems.set([overlay]));

      const opacity = () => {
        let result: number | undefined;
        leaflet.map.eachLayer((layer) => {
          if (
            layer instanceof ImageryProviderLeafletTileLayer &&
            layer.imageryProvider === parts.imageryProvider
          ) {
            result = layer.options.opacity;
          }
        });
        return result;
      };
      expect(opacity()).toBe(0.5);

      // The imagery sync goes through every map layer, to remove the ones it no longer has
      const eachLayer = spyOn(leaflet.map, "eachLayer").and.callThrough();
      runInAction(() => {
        parts.alpha = 0.3;
      });
      expect(eachLayer).not.toHaveBeenCalled();
      expect(opacity()).toBe(0.3);
    });
  });
});

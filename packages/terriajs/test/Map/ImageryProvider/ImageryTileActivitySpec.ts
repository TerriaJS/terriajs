import L from "leaflet";
import ImageryProvider from "terriajs-cesium/Source/Scene/ImageryProvider";
import {
  getTileActivity,
  tileFinished,
  tileRequested,
  trackLeafletTiles,
  trackRequestImage,
  waitForTilesLoaded
} from "../../../lib/Map/ImageryProvider/ImageryTileActivity";

describe("ImageryTileActivity", function () {
  const options = { quietMs: 100, timeoutMs: 1000 };
  let provider: ImageryProvider;

  beforeEach(function () {
    provider = {} as ImageryProvider;
    jasmine.clock().install();
  });

  afterEach(function () {
    jasmine.clock().uninstall();
  });

  describe("waitForTilesLoaded", function () {
    it("waits for a tile to be requested and loaded, then for the quiet period", function () {
      const onLoaded = jasmine.createSpy("onLoaded");
      waitForTilesLoaded(provider, options, onLoaded);

      // No tiles requested yet
      jasmine.clock().tick(200);
      expect(onLoaded).not.toHaveBeenCalled();

      tileRequested(provider);
      jasmine.clock().tick(200);
      expect(onLoaded).not.toHaveBeenCalled();

      tileFinished(provider);
      jasmine.clock().tick(50);
      expect(onLoaded).not.toHaveBeenCalled();
      jasmine.clock().tick(100);
      expect(onLoaded).toHaveBeenCalledTimes(1);
    });

    it("restarts the quiet period when another tile is requested", function () {
      const onLoaded = jasmine.createSpy("onLoaded");
      waitForTilesLoaded(provider, options, onLoaded);

      tileRequested(provider);
      tileFinished(provider);
      jasmine.clock().tick(50);
      tileRequested(provider);
      jasmine.clock().tick(100);
      expect(onLoaded).not.toHaveBeenCalled();

      tileFinished(provider);
      jasmine.clock().tick(150);
      expect(onLoaded).toHaveBeenCalledTimes(1);
    });

    it("calls back after the timeout if tiles are still loading", function () {
      const onLoaded = jasmine.createSpy("onLoaded");
      waitForTilesLoaded(provider, options, onLoaded);
      tileRequested(provider);

      jasmine.clock().tick(999);
      expect(onLoaded).not.toHaveBeenCalled();
      jasmine.clock().tick(1);
      expect(onLoaded).toHaveBeenCalledTimes(1);

      // Only once
      tileFinished(provider);
      jasmine.clock().tick(2000);
      expect(onLoaded).toHaveBeenCalledTimes(1);
    });

    it("can be cancelled", function () {
      const onLoaded = jasmine.createSpy("onLoaded");
      const cancel = waitForTilesLoaded(provider, options, onLoaded);
      tileRequested(provider);
      tileFinished(provider);
      cancel();

      jasmine.clock().tick(2000);
      expect(onLoaded).not.toHaveBeenCalled();
    });
  });

  describe("trackRequestImage", function () {
    it("reports requests once, even if called more than once", async function () {
      jasmine.clock().uninstall();
      let resolveImage!: (image: HTMLImageElement) => void;
      const trackedProvider = {
        requestImage: () =>
          new Promise<HTMLImageElement>((resolve) => (resolveImage = resolve))
      } as unknown as ImageryProvider;

      trackRequestImage(trackedProvider);
      trackRequestImage(trackedProvider);

      const result = trackedProvider.requestImage(0, 0, 0);
      expect(getTileActivity(trackedProvider).requested).toBe(1);
      expect(getTileActivity(trackedProvider).pending).toBe(1);

      resolveImage(new Image());
      await result;
      await Promise.resolve();
      expect(getTileActivity(trackedProvider).pending).toBe(0);
      jasmine.clock().install();
    });

    it("doesn't count throttled requests", function () {
      const trackedProvider = {
        requestImage: () => undefined
      } as unknown as ImageryProvider;

      trackRequestImage(trackedProvider);
      expect(trackedProvider.requestImage(0, 0, 0)).toBeUndefined();
      expect(getTileActivity(trackedProvider).requested).toBe(0);
    });
  });

  describe("trackLeafletTiles", function () {
    let layer: L.GridLayer;

    beforeEach(function () {
      layer = new L.GridLayer();
      trackLeafletTiles(layer, provider);
    });

    it("reports a tile as requested when it starts loading, and finished when it loads", function () {
      const tile = document.createElement("img");
      layer.fire("tileloadstart", { tile });
      expect(getTileActivity(provider).requested).toBe(1);
      expect(getTileActivity(provider).pending).toBe(1);

      layer.fire("tileload", { tile });
      expect(getTileActivity(provider).pending).toBe(0);
    });

    ["tileerror", "tileabort", "tileunload"].forEach((event) => {
      it(`reports a tile as finished on ${event}`, function () {
        const tile = document.createElement("img");
        layer.fire("tileloadstart", { tile });
        layer.fire(event, { tile });
        expect(getTileActivity(provider).pending).toBe(0);
      });
    });

    it("finishes each tile once", function () {
      const loaded = document.createElement("img");
      const loading = document.createElement("img");
      layer.fire("tileloadstart", { tile: loaded });
      layer.fire("tileloadstart", { tile: loading });

      layer.fire("tileload", { tile: loaded });
      layer.fire("tileunload", { tile: loaded });
      expect(getTileActivity(provider).pending).toBe(1);
    });
  });
});

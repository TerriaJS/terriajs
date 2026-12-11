import L from "leaflet";
import Color from "terriajs-cesium/Source/Core/Color";
import {
  BillboardImageCache,
  BillboardItem,
  getSprite,
  leafletZoomEasing,
  RELEASED_IMAGES_MS
} from "../../../lib/Map/Leaflet/LeafletBillboardCanvas";

describe("LeafletBillboardCanvas", function () {
  describe("leafletZoomEasing", function () {
    it("runs from 0 to 1", function () {
      expect(leafletZoomEasing(0)).toBeCloseTo(0, 5);
      expect(leafletZoomEasing(1)).toBeCloseTo(1, 5);
    });

    it("eases out like Leaflet's cubic-bezier(0, 0, 0.25, 1)", function () {
      let previous = 0;
      for (let t = 0.05; t <= 1; t += 0.05) {
        const k = leafletZoomEasing(t);
        expect(k).toBeGreaterThanOrEqual(previous);
        previous = k;
      }
      // Ease-out: well past halfway at the midpoint
      expect(leafletZoomEasing(0.5)).toBeGreaterThan(0.8);
    });
  });

  describe("BillboardItem", function () {
    function item() {
      const result = new BillboardItem({}, L.latLng(0, 0));
      result.imageWidth = 10;
      result.imageHeight = 20;
      return result;
    }

    it("uses the image size and scale when width and height aren't set", function () {
      const i = item();
      i.scale = 2;
      expect(i.drawWidth).toBe(20);
      expect(i.drawHeight).toBe(40);
      i.width = 8;
      expect(i.drawWidth).toBe(8);
    });

    it("anchors like the DOM markers did", function () {
      const i = item();
      // Centred
      expect(i.anchorX).toBe(5);
      expect(i.anchorY).toBe(10);
      // Bottom origin (Cesium VerticalOrigin.BOTTOM = 1) puts the point at the bottom edge
      i.verticalOrigin = 1;
      expect(i.anchorY).toBe(20);
      // Pixel offsets move the icon, so the anchor moves the opposite way
      i.pixelOffsetX = 3;
      i.pixelOffsetY = -4;
      expect(i.anchorX).toBe(2);
      expect(i.anchorY).toBe(24);
    });

    it("hit-tests the icon rectangle", function () {
      const i = item();
      i.cacheLayout();
      expect(i.contains(100, 100, 100, 100)).toBe(true);
      expect(i.contains(100, 100, 104, 109)).toBe(true);
      expect(i.contains(100, 100, 106, 100)).toBe(false);
      expect(i.contains(100, 100, 100, 111)).toBe(false);
    });
  });

  describe("getSprite", function () {
    function canvas(width: number, height: number) {
      const result = document.createElement("canvas");
      result.width = width;
      result.height = height;
      return result;
    }

    it("uses a canvas that's already the drawn size as it is", function () {
      const image = canvas(20, 10);
      expect(getSprite(image, 10, 5, 2)).toBe(image);
    });

    it("renders an image at the drawn size once", function () {
      const image = canvas(20, 10);
      const sprite = getSprite(image, 20, 10, 2);
      expect(sprite).not.toBe(image);
      expect([sprite.width, sprite.height]).toEqual([40, 20]);
      expect(getSprite(image, 20, 10, 2)).toBe(sprite);
    });
  });

  describe("BillboardImageCache", function () {
    const image =
      "data:image/svg+xml;base64," +
      btoa(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="white"/></svg>'
      );
    const broken = "data:image/png;base64,bm90IGFuIGltYWdl";
    let cache: BillboardImageCache;
    // Released images are shared between caches for a while, so each spec uses its own tint
    let tints = 0;
    let tint: Color;

    beforeEach(function () {
      cache = new BillboardImageCache();
      tints++;
      tint = Color.fromBytes(tints, 100, 200);
    });

    afterEach(function () {
      cache.destroy();
    });

    it("loads each image and tint once", async function () {
      const tinted = cache.load(image, tint);
      expect(cache.load(image, tint)).toBe(tinted);
      expect(cache.load(image, Color.WHITE)).not.toBe(tinted);
      await tinted;
    });

    it("tries a failed image again on the next request", async function () {
      const failed = cache.load(broken, Color.WHITE);
      await expectAsync(failed).toBeRejected();
      const retry = cache.load(broken, Color.WHITE);
      expect(retry).not.toBe(failed);
      await expectAsync(retry).toBeRejected();
    });

    it("doesn't share images with another cache", async function () {
      const other = new BillboardImageCache();
      const tinted = cache.load(image, tint);
      expect(other.load(image, tint)).not.toBe(tinted);
      other.destroy();
      await tinted;
    });

    describe("when destroyed", function () {
      beforeEach(function () {
        jasmine.clock().install();
      });

      afterEach(function () {
        jasmine.clock().uninstall();
      });

      it("hands its images to a new cache for a short time", function () {
        const tinted = cache.load(image, tint);
        cache.destroy();
        jasmine.clock().tick(RELEASED_IMAGES_MS - 1);
        const replacement = new BillboardImageCache();
        expect(replacement.load(image, tint)).toBe(tinted);
        // The replacement keeps it after the grace period
        jasmine.clock().tick(1);
        expect(replacement.load(image, tint)).toBe(tinted);
        replacement.destroy();
      });

      it("releases its images after a short time", function () {
        const tinted = cache.load(image, tint);
        cache.destroy();
        jasmine.clock().tick(RELEASED_IMAGES_MS);
        expect(new BillboardImageCache().load(image, tint)).not.toBe(tinted);
      });
    });
  });
});

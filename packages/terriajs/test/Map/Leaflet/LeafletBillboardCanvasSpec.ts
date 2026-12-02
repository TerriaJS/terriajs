import L from "leaflet";
import Color from "terriajs-cesium/Source/Core/Color";
import {
  BillboardItem,
  leafletZoomEasing,
  loadBillboardImage,
  MAX_CACHED_IMAGES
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
      expect(i.contains(100, 100, 100, 100)).toBe(true);
      expect(i.contains(100, 100, 104, 109)).toBe(true);
      expect(i.contains(100, 100, 106, 100)).toBe(false);
      expect(i.contains(100, 100, 100, 111)).toBe(false);
    });
  });

  describe("loadBillboardImage", function () {
    const image =
      "data:image/svg+xml;base64," +
      btoa(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="white"/></svg>'
      );

    it("loads each image and tint once", async function () {
      const red = loadBillboardImage(image, Color.RED);
      expect(loadBillboardImage(image, Color.RED)).toBe(red);
      expect(loadBillboardImage(image, Color.BLUE)).not.toBe(red);
      await red;
    });

    it("tries a failed image again on the next request", async function () {
      const url = "data:image/png;base64,bm90IGFuIGltYWdl";
      const failed = loadBillboardImage(url, Color.WHITE);
      await expectAsync(failed).toBeRejected();
      const retry = loadBillboardImage(url, Color.WHITE);
      expect(retry).not.toBe(failed);
      await expectAsync(retry).toBeRejected();
    });

    it("drops the least recently used image past the cap", async function () {
      const tint = (i: number) =>
        Color.fromBytes(i % 256, Math.floor(i / 256), 200);
      const first = loadBillboardImage(image, tint(0));
      const kept = loadBillboardImage(image, tint(1));
      const loads = [first, kept];
      for (let i = 2; i <= MAX_CACHED_IMAGES; i++) {
        loads.push(loadBillboardImage(image, tint(i)));
      }
      // Using an image makes it the most recently used
      expect(loadBillboardImage(image, tint(1))).toBe(kept);
      loads.push(loadBillboardImage(image, tint(MAX_CACHED_IMAGES + 1)));
      await Promise.all(loads);
      expect(loadBillboardImage(image, tint(1))).toBe(kept);
      expect(loadBillboardImage(image, tint(0))).not.toBe(first);
    });
  });
});

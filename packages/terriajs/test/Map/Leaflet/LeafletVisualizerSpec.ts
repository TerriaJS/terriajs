import L from "leaflet";
import Cartesian2 from "terriajs-cesium/Source/Core/Cartesian2";
import Cartesian3 from "terriajs-cesium/Source/Core/Cartesian3";
import Color from "terriajs-cesium/Source/Core/Color";
import JulianDate from "terriajs-cesium/Source/Core/JulianDate";
import CesiumMath from "terriajs-cesium/Source/Core/Math";
import writeTextToCanvas from "terriajs-cesium/Source/Core/writeTextToCanvas";
import BillboardGraphics from "terriajs-cesium/Source/DataSources/BillboardGraphics";
import CustomDataSource from "terriajs-cesium/Source/DataSources/CustomDataSource";
import Entity from "terriajs-cesium/Source/DataSources/Entity";
import LabelGraphics from "terriajs-cesium/Source/DataSources/LabelGraphics";
import LeafletScene from "../../../lib/Map/Leaflet/LeafletScene";
import LeafletVisualizer from "../../../lib/Map/Leaflet/LeafletVisualizer";

describe("LeafletVisualizer", function () {
  let container: HTMLElement;
  let map: L.Map;
  let scene: LeafletScene;
  let dataSource: CustomDataSource;

  beforeEach(function () {
    container = document.createElement("div");
    container.style.width = "200px";
    container.style.height = "200px";
    document.body.appendChild(container);
    map = L.map(container, { center: [0, 0], zoom: 3 });
    scene = new LeafletScene(map);
    dataSource = new CustomDataSource();
  });

  afterEach(function () {
    map.remove();
    document.body.removeChild(container);
  });

  function visualize() {
    const visualizer = new LeafletVisualizer().visualizersCallback(
      scene,
      undefined,
      dataSource
    )[0];
    visualizer.update(JulianDate.now());
  }

  describe("billboard", function () {
    // Single opaque black pixel, drawn at 24 x 24
    const image =
      "data:image/gif;base64,R0lGODlhAQABAPAAAAAAAP///yH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==";
    let entity: Entity;
    let visualizer: ReturnType<
      LeafletVisualizer["visualizersCallback"]
    >[number];
    let update: () => void;

    beforeEach(function () {
      entity = dataSource.entities.add(
        new Entity({
          position: Cartesian3.fromDegrees(0, 0) as any,
          billboard: new BillboardGraphics({
            image,
            width: 24,
            height: 24,
            // Table styles pass a whole turn for "no rotation"
            rotation: 2 * Math.PI
          })
        })
      );
      visualizer = new LeafletVisualizer().visualizersCallback(
        scene,
        undefined,
        dataSource
      )[0];
      update = () => visualizer.update(JulianDate.now());
    });

    /** Waits for image loads and the coalesced redraw on the next animation frame */
    async function drawn() {
      await new Promise((resolve) => setTimeout(resolve, 50));
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
    }

    function canvas() {
      return container.querySelector<HTMLCanvasElement>(
        "canvas.leaflet-terria-billboards"
      );
    }

    /** RGBA of the billboard canvas at an offset (CSS pixels) from the billboard's position */
    function pixelAt(dx: number, dy: number) {
      const c = canvas()!;
      const rect = c.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const point = map.latLngToContainerPoint([0, 0]);
      const x =
        (containerRect.left + point.x + dx - rect.left) *
        (c.width / rect.width);
      const y =
        (containerRect.top + point.y + dy - rect.top) *
        (c.height / rect.height);
      return c
        .getContext("2d")!
        .getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    }

    function alphaAt(dx: number, dy: number) {
      return pixelAt(dx, dy)[3];
    }

    /** A Leaflet mouse event at an offset (CSS pixels) from the billboard's position */
    function mouseEventAt(dx: number, dy: number, type: string) {
      const containerPoint = map.latLngToContainerPoint([0, 0]).add([dx, dy]);
      return {
        latlng: map.containerPointToLatLng(containerPoint),
        layerPoint: map.containerPointToLayerPoint(containerPoint),
        containerPoint,
        originalEvent: new MouseEvent(type)
      };
    }

    it("draws billboards on a canvas, not as DOM markers", async function () {
      update();
      await drawn();
      expect(container.querySelector(".leaflet-marker-icon")).toBeNull();
      expect(canvas()).not.toBeNull();
      expect(alphaAt(0, 0)).toBeGreaterThan(0);
      expect(alphaAt(10, 10)).toBeGreaterThan(0);
      expect(alphaAt(20, 0)).toBe(0);
    });

    it("redraws a billboard when its size changes", async function () {
      update();
      await drawn();
      expect(alphaAt(14, 0)).toBe(0);
      entity.billboard!.width = 32 as any;
      update();
      await drawn();
      expect(alphaAt(14, 0)).toBeGreaterThan(0);
    });

    it("rotates a billboard, but draws a whole turn unrotated", async function () {
      update();
      await drawn();
      // A corner of the square icon is covered when unrotated...
      expect(alphaAt(11, 11)).toBeGreaterThan(0);
      entity.billboard!.rotation = CesiumMath.toRadians(45) as any;
      update();
      await drawn();
      // ...and uncovered when it's turned by 45 degrees
      expect(alphaAt(11, 11)).toBe(0);
    });

    it("rotates counter-clockwise, like Cesium billboards", async function () {
      // An image whose left half is opaque and right half transparent
      const half = document.createElement("canvas");
      half.width = 2;
      half.height = 2;
      const ctx = half.getContext("2d")!;
      ctx.fillRect(0, 0, 1, 2);
      entity.billboard!.image = half.toDataURL() as any;
      // A quarter turn counter-clockwise moves the left half to the bottom
      entity.billboard!.rotation = CesiumMath.toRadians(90) as any;
      update();
      await drawn();
      expect(alphaAt(0, 8)).toBeGreaterThan(0);
      expect(alphaAt(0, -8)).toBe(0);
    });

    it("removes a billboard when its entity is removed", async function () {
      update();
      await drawn();
      dataSource.entities.remove(entity);
      update();
      await drawn();
      expect(alphaAt(0, 0)).toBe(0);
    });

    it("raises featureClicked for clicks on the icon only", async function () {
      update();
      await drawn();
      const clicked = jasmine.createSpy("featureClicked");
      scene.featureClicked.addEventListener(clicked);
      map.fire("click", mouseEventAt(5, 5, "click"));
      expect(clicked).toHaveBeenCalledTimes(1);
      expect(clicked.calls.mostRecent().args[0]).toBe(entity);
      map.fire("click", mouseEventAt(40, 0, "click"));
      expect(clicked).toHaveBeenCalledTimes(1);
    });

    it("shows a pointer cursor over an icon", async function () {
      update();
      await drawn();
      map.fire("mousemove", mouseEventAt(0, 0, "mousemove"));
      expect(container.style.getPropertyValue("cursor")).toBe("pointer");
      // Important, to win over `.leaflet-container { cursor: auto !important }`
      expect(container.style.getPropertyPriority("cursor")).toBe("important");
      map.fire("mousemove", mouseEventAt(40, 0, "mousemove"));
      expect(container.style.getPropertyValue("cursor")).toBe("");
    });

    it("keeps the pointer cursor while another layer's icon is under the mouse", async function () {
      // Another layer's icon, 10 pixels to the right, overlapping this one
      const other = new CustomDataSource();
      other.entities.add(
        new Entity({
          position: Cartesian3.fromDegrees(0, 0) as any,
          billboard: new BillboardGraphics({
            image,
            width: 24,
            height: 24,
            pixelOffset: new Cartesian2(10, 0) as any
          })
        })
      );
      const otherVisualizer = new LeafletVisualizer().visualizersCallback(
        scene,
        undefined,
        other
      )[0];
      update();
      otherVisualizer.update(JulianDate.now());
      await drawn();
      const cursor = () => container.style.getPropertyValue("cursor");
      map.fire("mousemove", mouseEventAt(0, 0, "mousemove"));
      expect(cursor()).toBe("pointer");
      // Off this layer's icon, still on the other's
      map.fire("mousemove", mouseEventAt(18, 0, "mousemove"));
      expect(cursor()).toBe("pointer");
      map.fire("mousemove", mouseEventAt(40, 0, "mousemove"));
      expect(cursor()).toBe("");
      otherVisualizer.destroy();
    });

    it("draws a billboard moved south over the billboards north of it", async function () {
      const white = document.createElement("canvas");
      white.width = 1;
      white.height = 1;
      const ctx = white.getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 1, 1);
      entity.billboard!.image = white.toDataURL() as any;
      entity.billboard!.color = Color.RED as any;
      // A blue icon a few pixels north, overlapping the red one
      const blue = dataSource.entities.add(
        new Entity({
          position: Cartesian3.fromDegrees(0, 1) as any,
          billboard: new BillboardGraphics({
            image: white.toDataURL(),
            color: Color.BLUE,
            width: 24,
            height: 24
          })
        })
      );
      update();
      await drawn();
      expect(Array.from(pixelAt(0, 0))).toEqual([255, 0, 0, 255]);
      blue.position = Cartesian3.fromDegrees(0, -1) as any;
      update();
      await drawn();
      expect(Array.from(pixelAt(0, 0))).toEqual([0, 0, 255, 255]);
    });

    it("scales the canvas with the map while zooming, then draws icons at their size", async function () {
      update();
      await drawn();
      map.setZoom(map.getZoom() + 1);
      // Leaflet starts the zoom animation on the next frame
      await new Promise((resolve) => requestAnimationFrame(resolve));
      expect(canvas()!.style.transform).toContain("scale(2)");
      await new Promise((resolve) => setTimeout(resolve, 400));
      await drawn();
      expect(canvas()!.style.transform).not.toContain("scale");
      expect(alphaAt(10, 0)).toBeGreaterThan(0);
      expect(alphaAt(14, 0)).toBe(0);
    });

    it("includes billboards in getLatLngBounds", async function () {
      update();
      await drawn();
      const bounds = visualizer.getLatLngBounds();
      expect(bounds).toBeDefined();
      expect(bounds!.contains([0, 0])).toBe(true);
    });

    it("stacks billboard canvases by data source order", async function () {
      update();
      await drawn();
      visualizer.setStackOrder?.(5);
      expect(canvas()!.style.zIndex).toBe("5");
    });

    it("draws identical billboards at the same position once", async function () {
      dataSource.entities.add(
        new Entity({
          position: Cartesian3.fromDegrees(0, 0) as any,
          billboard: new BillboardGraphics({
            image,
            width: 24,
            height: 24
          })
        })
      );
      update();
      await drawn();
      const drawImage = spyOn(
        CanvasRenderingContext2D.prototype,
        "drawImage"
      ).and.callThrough();
      // Moving the map forces a full redraw
      map.panBy([3, 0], { animate: false });
      await drawn();
      expect(drawImage).toHaveBeenCalledTimes(1);
    });

    it("stops reading an unchanged static billboard's properties", async function () {
      update();
      await drawn();
      update();
      const getWidth = spyOn(
        entity.billboard!.width as any,
        "getValue"
      ).and.callThrough();
      update();
      update();
      expect(getWidth).not.toHaveBeenCalled();
    });
  });

  describe("label", function () {
    const font = "20px sans-serif";
    const text = "Jetty";

    function findMarker(): L.Marker | undefined {
      let marker: L.Marker | undefined;
      map.eachLayer(function (layer) {
        if (layer instanceof L.Marker) {
          marker = layer;
        }
      });
      return marker;
    }

    /**
     * Visualizes a single labelled entity and resolves with the icon options
     * once the label has been rendered to a canvas (which happens
     * asynchronously, after the generated data URL has loaded into an image).
     */
    async function visualizeLabel(label: LabelGraphics): Promise<any> {
      dataSource.entities.add(
        new Entity({
          position: Cartesian3.fromDegrees(0, 0) as any,
          label
        })
      );
      visualize();

      const marker = findMarker();
      expect(marker).toBeDefined();

      for (let attempt = 0; attempt < 200; ++attempt) {
        const options = marker!.options.icon?.options as any;
        if (options?.iconUrl?.startsWith("data:image/png")) {
          return options;
        }
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      throw new Error("Timed out waiting for the label to be drawn");
    }

    /** Loads a data URL and returns its dimensions and a pixel accessor. */
    async function readImage(dataUrl: string) {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = dataUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      return {
        width: image.width,
        height: image.height,
        pixelAt: (x: number, y: number) =>
          Array.from(context.getImageData(x, y, 1, 1).data)
      };
    }

    it("passes the background colour through to the icon options", async function () {
      const options = await visualizeLabel(
        new LabelGraphics({
          text,
          font,
          fillColor: Color.WHITE,
          backgroundColor: Color.RED
        })
      );

      expect(options.backgroundColor).toBe(Color.RED.toCssColorString());
      expect(options.color).toBe(Color.WHITE.toCssColorString());
    });

    it("fills the rendered label with the background colour", async function () {
      const options = await visualizeLabel(
        new LabelGraphics({
          text,
          font,
          fillColor: Color.WHITE,
          backgroundColor: Color.RED
        })
      );
      const image = await readImage(options.iconUrl);

      // The padding guarantees the corners are background rather than glyph.
      expect(image.pixelAt(0, 0)).toEqual([255, 0, 0, 255]);
      expect(image.pixelAt(image.width - 1, image.height - 1)).toEqual([
        255, 0, 0, 255
      ]);
    });

    it("leaves the background transparent when the label does not set one", async function () {
      const options = await visualizeLabel(
        new LabelGraphics({ text, font, fillColor: Color.WHITE })
      );
      const image = await readImage(options.iconUrl);

      expect(options.backgroundColor).toBe(
        Color.TRANSPARENT.toCssColorString()
      );
      expect(image.pixelAt(0, 0)[3]).toBe(0);
    });

    it("pads the rendered label around the glyphs", async function () {
      const options = await visualizeLabel(
        new LabelGraphics({
          text,
          font,
          fillColor: Color.WHITE,
          backgroundColor: Color.RED
        })
      );
      const image = await readImage(options.iconUrl);
      const unpadded = writeTextToCanvas(text, {
        fillColor: Color.WHITE,
        font
      })!;

      expect(unpadded).toBeDefined();
      expect(image.width).toBe(unpadded.width + 10);
      expect(image.height).toBe(unpadded.height + 10);
    });
  });
});

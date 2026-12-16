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
import LabelStyle from "terriajs-cesium/Source/Scene/LabelStyle";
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

  const M = (n: string) =>
    ((window as any).__M ??= []).push(n + "@" + Math.round(performance.now()));
  /** Waits for image loads and the coalesced redraw on the next animation frame */
  async function drawn() {
    M("drawn:start");
    await new Promise((resolve) => setTimeout(resolve, 50));
    M("drawn:timeout");
    await new Promise((resolve) =>
      requestAnimationFrame(() => {
        M("drawn:raf1");
        requestAnimationFrame(resolve);
      })
    );
    M("drawn:raf2");
  }

  function canvas() {
    return container.querySelector<HTMLCanvasElement>(
      "canvas.leaflet-terria-billboards"
    );
  }

  /**
   * Reads the billboard canvas once, and returns the RGBA at an offset (CSS pixels) from the
   * position (0, 0). Reading it a pixel at a time took over 10 seconds per label in Firefox.
   */
  function readPixels() {
    const c = canvas()!;
    const rect = c.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const point = map.latLngToContainerPoint([0, 0]);
    const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    return (dx: number, dy: number) => {
      const x = Math.floor(
        (containerRect.left + point.x + dx - rect.left) * (c.width / rect.width)
      );
      const y = Math.floor(
        (containerRect.top + point.y + dy - rect.top) * (c.height / rect.height)
      );
      const i = 4 * (y * c.width + x);
      return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    };
  }

  function pixelAt(dx: number, dy: number) {
    return readPixels()(dx, dy);
  }

  function alphaAt(dx: number, dy: number) {
    return pixelAt(dx, dy)[3];
  }

  /** A Leaflet mouse event at an offset (CSS pixels) from the position (0, 0) */
  function mouseEventAt(dx: number, dy: number, type: string) {
    const containerPoint = map.latLngToContainerPoint([0, 0]).add([dx, dy]);
    return {
      latlng: map.containerPointToLatLng(containerPoint),
      layerPoint: map.containerPointToLayerPoint(containerPoint),
      containerPoint,
      originalEvent: new MouseEvent(type)
    };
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
    // Single opaque black pixel
    const image =
      "data:image/gif;base64,R0lGODlhAQABAPAAAAAAAP///yH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==";
    let update: () => void;

    function addLabel(label: LabelGraphics, billboard?: BillboardGraphics) {
      const entity = dataSource.entities.add(
        new Entity({
          position: Cartesian3.fromDegrees(0, 0) as any,
          label,
          billboard
        })
      );
      const visualizer = new LeafletVisualizer().visualizersCallback(
        scene,
        undefined,
        dataSource
      )[0];
      update = () => visualizer.update(JulianDate.now());
      return entity;
    }

    async function show() {
      update();
      await drawn();
    }

    /** Extent (CSS pixels from the position) of the drawn, non-transparent pixels */
    function drawnExtent() {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      const pixelAt = readPixels();
      for (let dy = -60; dy <= 60; dy++) {
        for (let dx = -90; dx <= 90; dx++) {
          if (pixelAt(dx, dy)[3] > 0) {
            minX = Math.min(minX, dx);
            maxX = Math.max(maxX, dx);
            minY = Math.min(minY, dy);
            maxY = Math.max(maxY, dy);
          }
        }
      }
      return { width: maxX - minX + 1, height: maxY - minY + 1, minY };
    }

    function countRedPixels() {
      let count = 0;
      const pixelAt = readPixels();
      for (let dy = -40; dy <= 40; dy++) {
        for (let dx = -80; dx <= 80; dx++) {
          const [r, g, b, a] = pixelAt(dx, dy);
          if (a > 200 && r > 200 && g < 80 && b < 80) count++;
        }
      }
      return count;
    }

    it("draws labels on the billboard canvas, not as DOM markers", async function () {
      addLabel(new LabelGraphics({ text, font, fillColor: Color.WHITE }));
      await show();
      expect(container.querySelector(".leaflet-marker-icon")).toBeNull();
      expect(drawnExtent().width).toBeGreaterThan(0);
    });

    it("fills the label with the background colour", async function () {
      addLabel(
        new LabelGraphics({
          text,
          font,
          fillColor: Color.WHITE,
          backgroundColor: Color.RED
        })
      );
      await show();
      // The padding guarantees the top edge is background rather than glyph
      expect(pixelAt(0, drawnExtent().minY + 1)).toEqual([255, 0, 0, 255]);
    });

    it("leaves the background transparent when the label doesn't set one", async function () {
      addLabel(new LabelGraphics({ text, font, fillColor: Color.WHITE }));
      await show();
      const unpadded = writeTextToCanvas(text, {
        fillColor: Color.WHITE,
        font
      })!;
      // Top-left corner of the padded label
      expect(
        alphaAt(-(unpadded.width + 10) / 2 + 1, -(unpadded.height + 10) / 2 + 1)
      ).toBe(0);
    });

    it("pads the label around the glyphs", async function () {
      addLabel(
        new LabelGraphics({
          text,
          font,
          fillColor: Color.WHITE,
          backgroundColor: Color.RED
        })
      );
      await show();
      const unpadded = writeTextToCanvas(text, {
        fillColor: Color.WHITE,
        font
      })!;
      const extent = drawnExtent();
      expect(extent.width).toBe(unpadded.width + 10);
      expect(extent.height).toBe(unpadded.height + 10);
    });

    /** Runs `run` with the window's device pixel ratio set to `ratio` */
    async function withDevicePixelRatio(
      ratio: number,
      run: () => Promise<void>
    ) {
      const original = Object.getOwnPropertyDescriptor(
        window,
        "devicePixelRatio"
      );
      Object.defineProperty(window, "devicePixelRatio", {
        configurable: true,
        value: ratio
      });
      try {
        await run();
      } finally {
        delete (window as any).devicePixelRatio;
        if (original) {
          Object.defineProperty(window, "devicePixelRatio", original);
        }
      }
    }

    it("sizes fonts in any unit on high-density screens", async function () {
      M("SPEC1");
      await withDevicePixelRatio(2, async () => {
        const entity = addLabel(
          new LabelGraphics({
            text,
            font,
            fillColor: Color.WHITE,
            backgroundColor: Color.RED
          })
        );
        await show();
        const inPixels = drawnExtent();
        // 15pt is 20px
        entity.label!.font = "15pt sans-serif" as any;
        await show();
        expect(drawnExtent()).toEqual(inPixels);
      });
    });

    it("renders static labels again when the device pixel ratio changes", async function () {
      M("SPEC2");
      const entity = addLabel(
        new LabelGraphics({ text, font, fillColor: Color.WHITE })
      );
      await show();
      update();
      const getText = spyOn(
        entity.label!.text as any,
        "getValue"
      ).and.callThrough();
      const pixelsWide = canvas()!.width;
      await withDevicePixelRatio(
        2 * (window.devicePixelRatio || 1),
        async () => {
          await show();
          expect(getText).toHaveBeenCalled();
          expect(canvas()!.width).toBe(2 * pixelsWide);
        }
      );
    });

    it("draws the outline when the label style includes it", async function () {
      addLabel(
        new LabelGraphics({
          text,
          font,
          fillColor: Color.WHITE,
          outlineColor: Color.RED,
          outlineWidth: 3,
          style: LabelStyle.FILL_AND_OUTLINE
        })
      );
      await show();
      expect(countRedPixels()).toBeGreaterThan(0);
    });

    it("doesn't draw the outline for a fill-only label", async function () {
      addLabel(
        new LabelGraphics({
          text,
          font,
          fillColor: Color.WHITE,
          outlineColor: Color.RED,
          outlineWidth: 3,
          style: LabelStyle.FILL
        })
      );
      await show();
      expect(countRedPixels()).toBe(0);
    });

    it("draws labels above billboards", async function () {
      addLabel(
        new LabelGraphics({
          text,
          font,
          fillColor: Color.WHITE,
          backgroundColor: Color.RED
        }),
        new BillboardGraphics({ image, width: 24, height: 24 })
      );
      await show();
      // The label's padding covers the centre of the black square icon
      expect(pixelAt(0, drawnExtent().minY + 1)).toEqual([255, 0, 0, 255]);
    });

    it("raises featureClicked for clicks on a label", async function () {
      const entity = addLabel(
        new LabelGraphics({ text, font, fillColor: Color.WHITE })
      );
      await show();
      const clicked = jasmine.createSpy("featureClicked");
      scene.featureClicked.addEventListener(clicked);
      map.fire("click", mouseEventAt(0, 0, "click"));
      expect(clicked).toHaveBeenCalledTimes(1);
      expect(clicked.calls.mostRecent().args[0]).toBe(entity);
    });

    it("stops reading an unchanged static label's properties", async function () {
      const entity = addLabel(
        new LabelGraphics({ text, font, fillColor: Color.WHITE })
      );
      await show();
      update();
      const getText = spyOn(
        entity.label!.text as any,
        "getValue"
      ).and.callThrough();
      update();
      update();
      expect(getText).not.toHaveBeenCalled();
    });
  });
  it("zz report marks", function () {
    expect(
      ((window as any).__M ?? [])
        .filter((m: string) => true)
        .slice(-60)
        .join(" ")
    ).toBe("show");
  });
});

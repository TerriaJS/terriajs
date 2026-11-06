import L from "leaflet";
import Cartesian3 from "terriajs-cesium/Source/Core/Cartesian3";
import Cartographic from "terriajs-cesium/Source/Core/Cartographic";
import Ellipsoid from "terriajs-cesium/Source/Core/Ellipsoid";
import CesiumEvent from "terriajs-cesium/Source/Core/Event";
import Matrix4 from "terriajs-cesium/Source/Core/Matrix4";
import Ray from "terriajs-cesium/Source/Core/Ray";
import Terria from "../../lib/Models/Terria";
import { ScaleBar, scaleBar } from "../../lib/ViewModels/ScaleBar";

const FRAME_MS = 16;

describe("scaleBar", function () {
  it("is the longest round distance under 100 pixels", function () {
    expect(scaleBar(1)).toEqual({ label: "50 m", width: 50 });
    expect(scaleBar(25)).toEqual({ label: "2 km", width: 80 });
  });

  it("keeps the bar under 100 pixels when a round distance would fill it", function () {
    expect(scaleBar(10)).toEqual({ label: "500 m", width: 50 });
  });

  it("is none when even a metre is wider than the bar", function () {
    expect(scaleBar(0.001)).toBeUndefined();
  });
});

describe("ScaleBar", function () {
  let terria: Terria;
  let scaleBarModel: ScaleBar;

  beforeEach(function () {
    terria = new Terria({ baseUrl: "./" });
    scaleBarModel = new ScaleBar(terria);
  });

  describe("on the 3D globe", function () {
    let scene: {
      postRender: CesiumEvent;
      canvas: { clientWidth: number; clientHeight: number };
      camera: { viewMatrix: Matrix4; getPickRay: () => Ray };
      globe: {
        ellipsoid: Ellipsoid;
        pick: jasmine.Spy<() => Cartesian3 | undefined>;
      };
    };

    // Two points about 1 km apart, so 1 km a pixel
    const positions = [
      Ellipsoid.WGS84.cartographicToCartesian(
        Cartographic.fromDegrees(149.0, -35.0)
      ),
      Ellipsoid.WGS84.cartographicToCartesian(
        Cartographic.fromDegrees(149.011, -35.0)
      )
    ];
    const pickBothPoints = () => {
      let next = 0;
      return () => positions[next++ % 2];
    };

    const renderFrame = () => scene.postRender.raiseEvent(scene);

    const moveCamera = () => {
      scene.camera.viewMatrix = Matrix4.multiplyByTranslation(
        scene.camera.viewMatrix,
        new Cartesian3(1, 0, 0),
        new Matrix4()
      );
    };

    beforeEach(function () {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2026, 0, 1));

      scene = {
        postRender: new CesiumEvent(),
        canvas: { clientWidth: 800, clientHeight: 600 },
        camera: {
          viewMatrix: Matrix4.clone(Matrix4.IDENTITY),
          getPickRay: () => new Ray()
        },
        globe: {
          ellipsoid: Ellipsoid.WGS84,
          pick: jasmine.createSpy("pick").and.callFake(pickBothPoints())
        }
      };
      spyOnProperty(terria, "cesium", "get").and.returnValue({
        scene
      } as any);
    });

    afterEach(function () {
      jasmine.clock().uninstall();
    });

    it("follows the view, and gives the map its scale", function () {
      scaleBarModel.follow();
      renderFrame();

      expect(scaleBarModel.bar?.label).toBe("100 km");
      expect(terria.mainViewer.scale).toBeCloseTo(
        100000 / (scaleBarModel.bar?.width ?? 0)
      );
    });

    it("does no work on frames where the view hasn't changed", function () {
      scaleBarModel.follow();
      for (let i = 0; i < 60; i++) {
        renderFrame();
        jasmine.clock().tick(FRAME_MS);
      }
      jasmine.clock().tick(1000);

      // One measure, of two globe picks, for the first frame only
      expect(scene.globe.pick).toHaveBeenCalledTimes(2);
    });

    it("measures at most every 200ms while the camera moves", function () {
      scaleBarModel.follow();
      // A second of the camera moving, at about 60 frames a second
      for (let i = 0; i < 60; i++) {
        moveCamera();
        renderFrame();
        jasmine.clock().tick(FRAME_MS);
      }
      jasmine.clock().tick(1000);

      const measures = scene.globe.pick.calls.count() / 2;
      expect(measures).toBeGreaterThanOrEqual(5);
      expect(measures).toBeLessThanOrEqual(7);
    });

    it("keeps trying while the globe can't be picked", function () {
      scene.globe.pick.and.returnValue(undefined);
      scaleBarModel.follow();
      renderFrame();
      expect(scaleBarModel.bar).toBeUndefined();

      scene.globe.pick.and.callFake(pickBothPoints());
      jasmine.clock().tick(250);
      renderFrame();
      expect(scaleBarModel.bar?.label).toBe("100 km");
    });

    it("stops following when told to", function () {
      const stop = scaleBarModel.follow();
      stop();
      expect(scene.postRender.numberOfListeners).toBe(0);
    });

    it("measures the next frame once, for a printout", function () {
      scaleBarModel.follow({ once: true });
      renderFrame();
      expect(scaleBarModel.bar?.label).toBe("100 km");
      expect(scene.postRender.numberOfListeners).toBe(0);

      moveCamera();
      renderFrame();
      expect(scene.globe.pick).toHaveBeenCalledTimes(2);
    });
  });

  describe("on the 2D map", function () {
    // Degrees of longitude a pixel: 0.011 is about 1 km at 35° south
    let degreesPerPixel: number;
    let map: L.Evented;

    beforeEach(function () {
      degreesPerPixel = 0.011;
      map = Object.assign(new (class extends L.Evented {})(), {
        getSize: () => L.point(800, 600),
        containerPointToLatLng: (point: L.PointExpression) =>
          L.latLng(-35, 149 + L.point(point).x * degreesPerPixel)
      });
      spyOnProperty(terria, "leaflet", "get").and.returnValue({ map } as any);
    });

    it("follows the map as it moves and zooms", function () {
      scaleBarModel.follow();
      expect(scaleBarModel.bar?.label).toBe("100 km");

      degreesPerPixel = 0.11;
      map.fire("zoomend");
      expect(scaleBarModel.bar?.label).toBe("1000 km");

      degreesPerPixel = 0.011;
      map.fire("moveend");
      expect(scaleBarModel.bar?.label).toBe("100 km");
    });

    it("stops following when told to", function () {
      const stop = scaleBarModel.follow();
      stop();

      degreesPerPixel = 0.11;
      map.fire("zoomend");
      expect(scaleBarModel.bar?.label).toBe("100 km");
    });

    it("measures the map once, for a printout", function () {
      scaleBarModel.follow({ once: true });
      expect(scaleBarModel.bar?.label).toBe("100 km");

      degreesPerPixel = 0.11;
      map.fire("zoomend");
      expect(scaleBarModel.bar?.label).toBe("100 km");
    });
  });
});

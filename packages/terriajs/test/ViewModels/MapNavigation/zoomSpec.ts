import {
  Category,
  ViewAction
} from "../../../lib/Core/Analytics/analyticEvents";
import Rectangle from "terriajs-cesium/Source/Core/Rectangle";
import CameraView from "../../../lib/Models/CameraView";
import Terria from "../../../lib/Models/Terria";
import {
  resetView,
  zoomIn,
  zoomOut
} from "../../../lib/ViewModels/MapNavigation/zoom";

describe("zoom", function () {
  let terria: Terria;
  let logEvent: jasmine.Spy;

  beforeEach(function () {
    terria = new Terria({ baseUrl: "./" });
    logEvent = spyOn(terria.analytics, "logEvent");
  });

  it("zooms the map in a step, and logs it", function () {
    const viewerZoomIn = spyOn(terria.currentViewer, "zoomIn");

    zoomIn(terria);

    expect(viewerZoomIn).toHaveBeenCalledTimes(1);
    expect(logEvent).toHaveBeenCalledWith(Category.view, ViewAction.zoomIn);
  });

  it("zooms the map out a step, and logs it", function () {
    const viewerZoomOut = spyOn(terria.currentViewer, "zoomOut");

    zoomOut(terria);

    expect(viewerZoomOut).toHaveBeenCalledTimes(1);
    expect(logEvent).toHaveBeenCalledWith(Category.view, ViewAction.zoomOut);
  });

  it("flies back to the map's home view, and logs it", function () {
    terria.mainViewer.homeCamera = CameraView.fromJson({
      west: 150,
      south: -34,
      east: 151,
      north: -33,
      position: { x: -4640000, y: 2570000, z: -3520000 },
      direction: { x: 0.72, y: -0.4, z: 0.55 },
      up: { x: 0.47, y: -0.26, z: -0.83 }
    });
    const zoomTo = spyOn(terria.currentViewer, "zoomTo");

    resetView(terria);

    expect(zoomTo).toHaveBeenCalledWith(terria.mainViewer.homeCamera, 1.5);
    expect(logEvent).toHaveBeenCalledWith(Category.view, ViewAction.reset);
  });

  it("flies to a home view that's only an extent as an extent", function () {
    const extent = Rectangle.fromDegrees(150, -34, 151, -33);
    terria.mainViewer.homeCamera = new CameraView(extent);
    const zoomTo = spyOn(terria.currentViewer, "zoomTo");

    resetView(terria);

    const [target, duration] = zoomTo.calls.mostRecent().args;
    expect(target instanceof Rectangle).toBe(true);
    expect(Rectangle.equals(target as Rectangle, extent)).toBe(true);
    expect(duration).toBe(1.5);
  });
});

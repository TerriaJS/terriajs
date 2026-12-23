import {
  Category,
  ViewAction
} from "../../../lib/Core/Analytics/analyticEvents";
import Rectangle from "terriajs-cesium/Source/Core/Rectangle";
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
    const zoomTo = spyOn(terria.currentViewer, "zoomTo");

    resetView(terria);

    expect(zoomTo).toHaveBeenCalledWith(terria.mainViewer.homeCamera, 1.5);
    expect(logEvent).toHaveBeenCalledWith(Category.view, ViewAction.reset);
  });

  it("flies to where a host has the home button go, and leaves the map's home view as it is", function () {
    const home = terria.mainViewer.homeCamera;
    const extent = Rectangle.fromDegrees(150, -34, 151, -33);
    terria.mainViewer.homeOverride = extent;
    const zoomTo = spyOn(terria.currentViewer, "zoomTo");

    resetView(terria);

    expect(zoomTo).toHaveBeenCalledWith(extent, 1.5);
    expect(terria.mainViewer.homeCamera).toBe(home);
  });

  it("flies back to the map's home view once the host has let the home button go", function () {
    terria.mainViewer.homeOverride = Rectangle.fromDegrees(150, -34, 151, -33);
    terria.mainViewer.homeOverride = undefined;
    const zoomTo = spyOn(terria.currentViewer, "zoomTo");

    resetView(terria);

    expect(zoomTo).toHaveBeenCalledWith(terria.mainViewer.homeCamera, 1.5);
  });
});

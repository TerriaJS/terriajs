import Terria from "../../lib/Models/Terria";
import ViewerMode, {
  MAP_VIEW_MODES,
  getViewerType,
  isViewerMode,
  setViewerMode
} from "../../lib/Models/ViewerMode";

describe("ViewerMode", function () {
  describe("isViewerMode", function () {
    it("accepts the map's view modes", function () {
      expect(MAP_VIEW_MODES.every(isViewerMode)).toBe(true);
    });

    it("rejects other names, including an object's own", function () {
      expect(isViewerMode("4d")).toBe(false);
      expect(isViewerMode("toString")).toBe(false);
      expect(isViewerMode("constructor")).toBe(false);
    });
  });

  describe("getViewerType", function () {
    it("shows 2D in Leaflet and both 3D modes in Cesium", function () {
      expect(getViewerType("2d")).toBe(ViewerMode.Leaflet);
      expect(getViewerType("3d")).toBe(ViewerMode.Cesium);
      expect(getViewerType("3dsmooth")).toBe(ViewerMode.Cesium);
    });

    it("has none for a name that isn't a view mode", function () {
      expect(getViewerType("toString")).toBeUndefined();
    });
  });

  describe("setViewerMode", function () {
    let terria: Terria;

    beforeEach(function () {
      terria = new Terria();
    });

    it("shows 3D with terrain, or smooth without", function () {
      setViewerMode("3d", terria.mainViewer);
      expect(terria.mainViewer.viewerMode).toBe(ViewerMode.Cesium);
      expect(terria.mainViewer.viewerOptions.useTerrain).toBe(true);

      setViewerMode("3dsmooth", terria.mainViewer);
      expect(terria.mainViewer.viewerMode).toBe(ViewerMode.Cesium);
      expect(terria.mainViewer.viewerOptions.useTerrain).toBe(false);
    });

    it("shows 2D, keeping the terrain choice for a return to 3D", function () {
      setViewerMode("3d", terria.mainViewer);
      setViewerMode("2d", terria.mainViewer);

      expect(terria.mainViewer.viewerMode).toBe(ViewerMode.Leaflet);
      expect(terria.mainViewer.viewerOptions.useTerrain).toBe(true);
    });

    it("reports a mode that doesn't exist, from callers without types, and changes nothing", function () {
      const error = spyOn(console, "error");
      setViewerMode("2d", terria.mainViewer);

      setViewerMode("toString" as never, terria.mainViewer);

      expect(error).toHaveBeenCalled();
      expect(terria.mainViewer.viewerMode).toBe(ViewerMode.Leaflet);
    });
  });

  it("can't be given another view mode from outside", function () {
    expect(Object.isFrozen(MAP_VIEW_MODES)).toBe(true);
  });
});

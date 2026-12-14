import { runInAction } from "mobx";
import SplitDirection from "terriajs-cesium/Source/Scene/SplitDirection";
import { beforeEach, describe, expect, it } from "vitest";
import { ConfigStrata } from "../../../Models/Config/TerriaConfig";
import ViewerMode, { setViewerMode } from "../../../Models/ViewerMode";
import { addBaseMaps, BASE_MAP_IMAGE, baseMap } from "../../test/baseMaps";
import { createTerria } from "../../test/terria";
import {
  baseMapChoices,
  currentBaseMapName,
  groundTransparency,
  is3d,
  isLowSpecQuality,
  setDisplaySettingsOpen,
  setGroundTransparency
} from "../displaySettings.model";
import {
  baseMapNote,
  hasTerrain,
  mapViewMode,
  selectBaseMap,
  selectMapViewMode,
  setMapQuality,
  setShowUnderground,
  setTerrainSide,
  setUseNativeResolution,
  terrainSide
} from "../../../ViewModels/MapSettings";

describe("display settings model", () => {
  // Choices are saved for the map's next start, in local storage
  beforeEach(() => localStorage.clear());

  it("opens and closes the display settings", () => {
    const { viewState } = createTerria();

    setDisplaySettingsOpen(viewState, true);
    expect(viewState.settingsPanelIsVisible).toBe(true);

    setDisplaySettingsOpen(viewState, false);
    expect(viewState.settingsPanelIsVisible).toBe(false);
  });

  describe("the view mode", () => {
    it("is 2D, 3D with terrain or smooth 3D", () => {
      const { terria } = createTerria();
      expect([mapViewMode(terria), is3d(terria)]).toEqual(["2d", false]);

      setViewerMode("3d", terria.mainViewer);
      expect([mapViewMode(terria), is3d(terria)]).toEqual(["3d", true]);

      setViewerMode("3dsmooth", terria.mainViewer);
      expect([mapViewMode(terria), is3d(terria)]).toEqual(["3dsmooth", true]);
    });

    it("has no terrain in 2D or smooth 3D, nor before the globe is there", () => {
      const { terria } = createTerria();
      expect(hasTerrain(terria)).toBe(false);

      setViewerMode("3dsmooth", terria.mainViewer);
      expect(hasTerrain(terria)).toBe(false);

      // 3D with terrain, but no globe drawn yet
      setViewerMode("3d", terria.mainViewer);
      expect(hasTerrain(terria)).toBe(false);
    });

    it("changes, and is saved for the map's next start", () => {
      const { terria } = createTerria();

      selectMapViewMode(terria, "3dsmooth");

      expect(mapViewMode(terria)).toBe("3dsmooth");
      expect(terria.getLocalProperty("viewermode")).toBe("3dsmooth");
    });

    it("stops splitting terrain when it changes", () => {
      const { terria } = createTerria();
      setTerrainSide(terria, "left");

      selectMapViewMode(terria, "3dsmooth");

      expect(terrainSide(terria)).toBe("both");
    });

    it("changes the base map to one it can show, saying so", async () => {
      const { terria } = createTerria();
      addBaseMaps(terria, [
        { name: "Flat", preferredViewerMode: "2d" },
        { name: "Streets" }
      ]);
      await terria.mainViewer.setBaseMap(baseMap(terria, "Flat"));

      selectMapViewMode(terria, "3dsmooth");

      await expect.poll(() => currentBaseMapName(terria)).toBe("Streets");
      expect(terria.getLocalProperty("basemap")).toBe("base-map-Streets");
      expect(terria.notificationState.currentNotification).toEqual(
        expect.objectContaining({
          title: "Basemap switched",
          message:
            "The 'Flat' basemap cannot be viewed in 3D. The Basemap has been changed to 'Streets'"
        })
      );
    });

    it("keeps a base map it can show, without saying anything", async () => {
      const { terria } = createTerria();
      addBaseMaps(terria, [{ name: "Streets" }]);
      await terria.mainViewer.setBaseMap(baseMap(terria, "Streets"));

      selectMapViewMode(terria, "3dsmooth");
      await Promise.resolve();

      expect(currentBaseMapName(terria)).toBe("Streets");
      expect(terria.notificationState.currentNotification).toBeUndefined();
    });
  });

  describe("the base map", () => {
    it("lists each choice with its name and picture", () => {
      const { terria } = createTerria();
      addBaseMaps(terria, [{ name: "Streets" }, { name: "Satellite" }]);

      expect(
        baseMapChoices(terria).map(({ id, name, image }) => ({
          id,
          name,
          image
        }))
      ).toEqual([
        {
          id: "base-map-Streets",
          name: "Streets",
          image: BASE_MAP_IMAGE
        },
        {
          id: "base-map-Satellite",
          name: "Satellite",
          image: BASE_MAP_IMAGE
        }
      ]);
    });

    it("changes, and is saved for the map's next start", async () => {
      const { terria } = createTerria();
      addBaseMaps(terria, [{ name: "Satellite" }]);

      selectBaseMap(terria, baseMap(terria, "Satellite"));

      await expect.poll(() => currentBaseMapName(terria)).toBe("Satellite");
      expect(terria.getLocalProperty("basemap")).toBe("base-map-Satellite");
    });

    it("changes the view mode to one it needs, saying so", async () => {
      const { terria } = createTerria();
      addBaseMaps(terria, [{ name: "Globe", preferredViewerMode: "3d" }]);

      selectBaseMap(terria, baseMap(terria, "Globe"));

      await expect
        .poll(() => terria.mainViewer.viewerMode)
        .toBe(ViewerMode.Cesium);
      expect(terria.notificationState.currentNotification).toEqual(
        expect.objectContaining({
          title: "Viewer mode switched",
          message:
            "The 'Globe' basemap cannot be viewed in 2D. The Map View has been changed to 3D"
        })
      );
    });

    it("says nothing when it needs the view mode the map's already in", async () => {
      const { terria } = createTerria();
      addBaseMaps(terria, [{ name: "Flat", preferredViewerMode: "2d" }]);

      selectBaseMap(terria, baseMap(terria, "Flat"));

      await expect.poll(() => currentBaseMapName(terria)).toBe("Flat");
      expect(terria.notificationState.currentNotification).toBeUndefined();
    });

    it("notes when it can only be seen in one view mode", async () => {
      const { terria } = createTerria();
      addBaseMaps(terria, [
        { name: "Flat", preferredViewerMode: "2d" },
        { name: "Streets" }
      ]);

      await terria.mainViewer.setBaseMap(baseMap(terria, "Streets"));
      expect(baseMapNote(terria)).toBeUndefined();

      await terria.mainViewer.setBaseMap(baseMap(terria, "Flat"));
      expect(baseMapNote(terria)).toBe(
        "⚠️ The selected basemap can only be viewed in 2D"
      );
    });
  });

  describe("the ground", () => {
    it("has a transparency to change in 3D, as a percentage", () => {
      const { terria } = createTerria();
      setViewerMode("3dsmooth", terria.mainViewer);
      expect(groundTransparency(terria)).toBe(0);

      setGroundTransparency(terria, 40);

      expect(groundTransparency(terria)).toBe(40);
      expect(terria.globeTranslucency).toBe(0.4);
    });

    it("has no transparency to change in 2D", () => {
      const { terria } = createTerria();

      setViewerMode("2d", terria.mainViewer);

      expect(groundTransparency(terria)).toBeUndefined();
    });

    it("has no transparency to change where the map's config turns it off", () => {
      const { terria } = createTerria();
      setViewerMode("3dsmooth", terria.mainViewer);

      runInAction(() =>
        terria.configParameters.update(ConfigStrata.definition, {
          disableBaseMapOpacityControl: true
        })
      );

      expect(groundTransparency(terria)).toBeUndefined();
    });
  });

  describe("terrain", () => {
    it("shows on one side of the map, splitting it, or on both", () => {
      const { terria } = createTerria();

      setTerrainSide(terria, "left");
      expect(terria.terrainSplitDirection).toBe(SplitDirection.LEFT);
      expect(terrainSide(terria)).toBe("left");
      expect(terria.showSplitter).toBe(true);

      setTerrainSide(terria, "right");
      expect(terrainSide(terria)).toBe("right");

      runInAction(() => {
        terria.showSplitter = false;
      });
      setTerrainSide(terria, "both");
      expect(terria.terrainSplitDirection).toBe(SplitDirection.NONE);
      expect(terrainSide(terria)).toBe("both");
      expect(terria.showSplitter).toBe(false);
    });

    it("shows what's underground, or hides it", () => {
      const { terria } = createTerria();

      setShowUnderground(terria, true);
      expect(terria.depthTestAgainstTerrainEnabled).toBe(false);

      setShowUnderground(terria, false);
      expect(terria.depthTestAgainstTerrainEnabled).toBe(true);
    });
  });

  describe("image quality", () => {
    it("uses the device's resolution, saved for the map's next start", () => {
      const { terria } = createTerria();

      setUseNativeResolution(terria, true);

      expect(terria.useNativeResolution).toBe(true);
      expect(terria.getLocalProperty("useNativeResolution")).toBe(true);
    });

    it("sets the map's quality, saved for the map's next start", () => {
      const { terria } = createTerria();

      setMapQuality(terria, 1.5);

      expect(terria.baseMaximumScreenSpaceError).toBe(1.5);
      expect(terria.getLocalProperty("baseMaximumScreenSpaceError")).toBe(
        "1.5"
      );
    });

    it("is low spec from 2.5, the fastest end of quality", () => {
      const { terria } = createTerria();

      setMapQuality(terria, 2.4);
      expect(isLowSpecQuality(terria)).toBe(false);

      setMapQuality(terria, 2.5);
      expect(isLowSpecQuality(terria)).toBe(true);
    });
  });
});

import i18next from "i18next";
import { action } from "mobx";
import SplitDirection from "terriajs-cesium/Source/Scene/SplitDirection";
import { isLowSpecQualityTier } from "../../Core/QualityTier";
import CatalogMemberMixin from "../../ModelMixins/CatalogMemberMixin";
import MappableMixin from "../../ModelMixins/MappableMixin";
import type Terria from "../../Models/Terria";
import ViewerMode, {
  getViewerType,
  isViewerMode,
  MapViewers,
  setViewerMode
} from "../../Models/ViewerMode";
import type ViewState from "../../ReactViewModels/ViewState";

/** The map's view modes: 3D with terrain, smooth 3D and 2D */
export type MapViewMode = keyof typeof MapViewers;

export const MAP_VIEW_MODES = Object.keys(MapViewers) as MapViewMode[];

/** Which side of a split map terrain shows on */
export type TerrainSide = "left" | "both" | "right";

/** Opens or closes the display settings, wherever they're opened from */
export const setDisplaySettingsOpen = action(
  (viewState: ViewState, isOpen: boolean): void => {
    viewState.settingsPanelIsVisible = isOpen;
  }
);

/** The map's view mode now */
export const mapViewMode = (terria: Terria): MapViewMode => {
  if (terria.mainViewer.viewerMode !== ViewerMode.Cesium) {
    return "2d";
  }
  return terria.mainViewer.viewerOptions.useTerrain ? "3d" : "3dsmooth";
};

/** Whether the map is 3D, where image optimisation and quality apply */
export const is3d = (terria: Terria): boolean =>
  terria.mainViewer.viewerMode === ViewerMode.Cesium;

/** Whether the map is 3D with terrain, where its terrain settings apply */
export const hasTerrain = (terria: Terria): boolean =>
  mapViewMode(terria) === "3d" && !!terria.cesium?.scene.globe;

const baseMapName = (baseMap: MappableMixin.Instance): string =>
  (CatalogMemberMixin.isMixedInto(baseMap) ? baseMap.name : undefined) ?? "";

// The short name of a map mode, 3D or 2D, in the user's language
const modeName = (mode: ViewerMode): string =>
  i18next.t(($) => $.settingPanel.mapModeNames[mode]);

const saveBaseMapPreference = (
  terria: Terria,
  baseMap: MappableMixin.Instance
): void => {
  // Kept for the map's next start; the map decides whether to use it
  if (baseMap.uniqueId) {
    terria.setLocalProperty("basemap", baseMap.uniqueId);
  }
};

/**
 * Changes the map's view mode, and its base map to one the mode can show if
 * it has to, telling the user. Splits terrain no longer
 */
export const selectMapViewMode = action(
  (terria: Terria, mode: MapViewMode): void => {
    const mainViewer = terria.mainViewer;
    terria.terrainSplitDirection = SplitDirection.NONE;
    setViewerMode(mode, mainViewer);

    const previousBaseMap = mainViewer.baseMap;
    void mainViewer.useViewerCompatibleBaseMap().then((baseMapChanged) => {
      const newBaseMap = mainViewer.baseMap;
      if (!baseMapChanged || !newBaseMap) {
        return;
      }
      saveBaseMapPreference(terria, newBaseMap);
      if (previousBaseMap) {
        const viewerMode = mainViewer.viewerMode;
        terria.notificationState.addNotificationToQueue({
          title: i18next.t(($) => $.settingPanel.baseMapSwitched.title),
          message: i18next.t(($) => $.settingPanel.baseMapSwitched.message, {
            currentBaseMap: baseMapName(previousBaseMap),
            newBaseMap: baseMapName(newBaseMap),
            mapMode: viewerMode ? modeName(viewerMode) : ""
          }),
          // Gone once the user changes either again
          ignore: () =>
            mainViewer.baseMap !== newBaseMap ||
            mainViewer.viewerMode !== viewerMode,
          showAsToast: true,
          toastVisibleDuration: 10
        });
      }
    });

    terria.setLocalProperty("viewermode", mode);
    terria.currentViewer.notifyRepaintRequired();
  }
);

/**
 * Changes the map's base map, and its view mode to one the base map needs if
 * it has one, telling the user
 */
export const selectBaseMap = (
  terria: Terria,
  baseMap: MappableMixin.Instance
): void => {
  const mainViewer = terria.mainViewer;
  const currentMode = mainViewer.viewerMode;
  const preferredMode = baseMap.preferredViewerMode
    ? getViewerType(baseMap.preferredViewerMode)
    : undefined;

  void mainViewer.setBaseMap(baseMap).then(() => {
    const switched =
      preferredMode &&
      currentMode &&
      preferredMode !== currentMode &&
      mainViewer.viewerMode === preferredMode;
    if (!switched) {
      return;
    }
    terria.notificationState.addNotificationToQueue({
      title: i18next.t(($) => $.settingPanel.viewerModeSwitched.title),
      message: i18next.t(($) => $.settingPanel.viewerModeSwitched.message, {
        newBaseMap: baseMapName(baseMap),
        currentMode: modeName(currentMode),
        newMode: modeName(preferredMode)
      }),
      ignore: () =>
        mainViewer.viewerMode !== preferredMode ||
        mainViewer.baseMap !== baseMap,
      showAsToast: true,
      toastVisibleDuration: 15
    });
  });

  saveBaseMapPreference(terria, baseMap);
};

/** The base maps the user can choose from, each with its name and image */
export const baseMapChoices = (terria: Terria) =>
  terria.baseMapsModel.baseMapItems.map(({ item, image }) => ({
    id: item.uniqueId ?? baseMapName(item),
    name: baseMapName(item),
    image,
    item
  }));

/** The name of the map's base map now, if it has one */
export const currentBaseMapName = (terria: Terria): string | undefined => {
  const baseMap = terria.mainViewer.baseMap;
  return baseMap ? baseMapName(baseMap) : undefined;
};

/** A note when the base map can only be seen in one view mode */
export const baseMapNote = (terria: Terria): string | undefined => {
  const mode = terria.mainViewer.baseMap?.preferredViewerMode;
  const viewerType =
    mode && isViewerMode(mode) ? getViewerType(mode) : undefined;
  if (!viewerType) {
    return undefined;
  }
  return i18next.t(($) => $.settingPanel.baseMapStatus.requiresViewerMode, {
    viewerMode: modeName(viewerType)
  });
};

/** Which side of a split map terrain shows on now */
export const terrainSide = (terria: Terria): TerrainSide => {
  if (terria.terrainSplitDirection === SplitDirection.LEFT) {
    return "left";
  }
  return terria.terrainSplitDirection === SplitDirection.RIGHT
    ? "right"
    : "both";
};

/** Shows terrain on one side of a split map, splitting it, or on both */
export const setTerrainSide = action(
  (terria: Terria, side: TerrainSide): void => {
    const directions = {
      left: SplitDirection.LEFT,
      both: SplitDirection.NONE,
      right: SplitDirection.RIGHT
    };
    terria.terrainSplitDirection = directions[side];
    if (side !== "both") {
      terria.showSplitter = true;
    }
    terria.currentViewer.notifyRepaintRequired();
  }
);

/** Whether what's underneath the terrain shows through it */
export const setShowUnderground = action(
  (terria: Terria, show: boolean): void => {
    terria.depthTestAgainstTerrainEnabled = !show;
    terria.currentViewer.notifyRepaintRequired();
  }
);

/** Uses the device's own resolution for the map, or the screen's */
export const setUseNativeResolution = (terria: Terria, use: boolean): void => {
  terria.setUseNativeResolution(use);
  terria.setLocalProperty("useNativeResolution", use);
};

/**
 * Sets the map's quality, from 1, the best, to 3, the fastest: its tiles'
 * maximum screen space error
 */
export const setMapQuality = (terria: Terria, quality: number): void => {
  terria.setBaseMaximumScreenSpaceError(quality);
  terria.setLocalProperty("baseMaximumScreenSpaceError", quality.toString());
  terria.cesium?.notifyIfShadowsSuppressed();
};

/** Whether the quality is low enough that shadows and resolution drop too */
export const isLowSpecQuality = (terria: Terria): boolean =>
  isLowSpecQualityTier(terria.baseMaximumScreenSpaceError);

/**
 * What the map's quality trades for performance, in the user's language:
 * below the default, 2, quality; from there, a balance; and at low-spec,
 * where shadows and resolution drop too, performance
 */
export const mapQualityDescription = (terria: Terria): string => {
  const quality = terria.baseMaximumScreenSpaceError;
  if (isLowSpecQualityTier(quality)) {
    return i18next.t(($) => $.settingPanel.qualityLabels.maximumPerformance);
  }
  return quality < 2
    ? i18next.t(($) => $.settingPanel.qualityLabels.lowerPerformance)
    : i18next.t(($) => $.settingPanel.qualityLabels.balancedPerformance);
};

/**
 * How see-through the ground is near the camera, as a percentage, where it
 * can be changed: in 3D, unless the map's config turns the control off
 */
export const groundTransparency = (terria: Terria): number | undefined => {
  if (terria.configParameters.disableBaseMapOpacityControl || !is3d(terria)) {
    return undefined;
  }

  return Math.round(terria.globeTranslucency * 100);
};

export const setGroundTransparency = action(
  (terria: Terria, percent: number): void => {
    terria.globeTranslucency = percent / 100;
  }
);

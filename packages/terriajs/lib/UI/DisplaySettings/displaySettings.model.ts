import i18next from "i18next";
import { action } from "mobx";
import { isLowSpecQualityTier } from "../../Core/QualityTier";
import type Terria from "../../Models/Terria";
import ViewerMode from "../../Models/ViewerMode";
import type ViewState from "../../ReactViewModels/ViewState";
import { baseMapName } from "../../ViewModels/MapSettings";

/** Opens or closes the display settings, wherever they're opened from */
export const setDisplaySettingsOpen = action(
  (viewState: ViewState, isOpen: boolean): void => {
    viewState.settingsPanelIsVisible = isOpen;
  }
);

/** Whether the map is 3D, where image optimisation and quality apply */
export const is3d = (terria: Terria): boolean =>
  terria.mainViewer.viewerMode === ViewerMode.Cesium;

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

import { runInAction } from "mobx";
import TerriaViewer from "../ViewModels/TerriaViewer";

enum ViewerMode {
  Cesium = "cesium",
  Leaflet = "leaflet"
}

/** The map's view modes: 3D with terrain, smooth 3D and 2D */
export const MAP_VIEW_MODES = Object.freeze(["3d", "3dsmooth", "2d"] as const);

export type MapViewMode = (typeof MAP_VIEW_MODES)[number];

export const isViewerMode = (mode: string): mode is MapViewMode =>
  (MAP_VIEW_MODES as readonly string[]).includes(mode);

/**
 * Returns the viewer type for the given viewer mode
 *
 * @param viewerMode 3d, 3dsmooth or 2d
 */
export function getViewerType(viewerMode: string): ViewerMode | undefined {
  // ViewerMode can either mean Leaflet|Cesium, the viewer's type, or
  // 3d|3dsmooth|2d, the view mode APIs use, for example to store the
  // preference in localStorage
  if (!isViewerMode(viewerMode)) {
    return undefined;
  }
  return viewerMode === "2d" ? ViewerMode.Leaflet : ViewerMode.Cesium;
}

export function setViewerMode(
  viewerMode: MapViewMode,
  viewer: TerriaViewer
): void {
  // Callers outside terriajs may not have the types to stop a wrong mode
  const viewerType = getViewerType(viewerMode);
  if (!viewerType) {
    console.error(
      `Trying to select ViewerMode ${viewerMode} that doesn't exist`
    );
    return;
  }
  runInAction(() => {
    viewer.viewerMode = viewerType;
    if (viewerType === ViewerMode.Cesium) {
      viewer.viewerOptions.useTerrain = viewerMode === "3d";
    }
  });
}

export default ViewerMode;

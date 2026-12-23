import { Category, ViewAction } from "../../Core/Analytics/analyticEvents";
import type Terria from "../../Models/Terria";

/** The map navigation's zoom controls, as an item and an element to hide */
export const ZOOM_CONTROL_ID = "zoom";

/** Zooms the map in a step */
export const zoomIn = (terria: Terria): void => {
  terria.analytics.logEvent(Category.view, ViewAction.zoomIn);
  terria.currentViewer.zoomIn();
};

/** Zooms the map out a step */
export const zoomOut = (terria: Terria): void => {
  terria.analytics.logEvent(Category.view, ViewAction.zoomOut);
  terria.currentViewer.zoomOut();
};

/**
 * Flies back to the map's home view. A home view that's only an extent is
 * flown to as one, which keeps the camera clear of the terrain there
 */
export const resetView = (terria: Terria): void => {
  terria.analytics.logEvent(Category.view, ViewAction.reset);
  const home = terria.mainViewer.homeCamera;
  terria.currentViewer.zoomTo(home.position ? home : home.rectangle, 1.5);
};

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
 * Flies back to the map's home view, or to where a host has the home button
 * go for now
 */
export const resetView = (terria: Terria): void => {
  terria.analytics.logEvent(Category.view, ViewAction.reset);
  const { homeOverride, homeCamera } = terria.mainViewer;
  terria.currentViewer.zoomTo(homeOverride ?? homeCamera, 1.5);
};

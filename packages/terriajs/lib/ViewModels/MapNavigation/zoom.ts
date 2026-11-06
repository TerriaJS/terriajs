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

/** Flies back to the map's home view */
export const resetView = (terria: Terria): void => {
  terria.analytics.logEvent(Category.view, ViewAction.reset);
  terria.currentViewer.zoomTo(terria.mainViewer.homeCamera, 1.5);
};

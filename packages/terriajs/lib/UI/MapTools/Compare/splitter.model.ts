import { action } from "mobx";
import type Terria from "../../../Models/Terria";
import { SPLITTER_TOOL_ID } from "../../../ViewModels/MapNavigation/splitter";
import { isElementShown } from "../../elements";

/** Whether the map can be split, and its config leaves the compare toggle shown */
export const isSplitterShown = (terria: Terria): boolean =>
  terria.currentViewer.canShowSplitter &&
  isElementShown(terria, SPLITTER_TOOL_ID);

/** Whether the map is split, so its splitter shows */
export const isSplit = (terria: Terria): boolean =>
  terria.showSplitter && terria.currentViewer.canShowSplitter;

/** Where the splitter can go, as fractions of the map's width and height */
export type SplitterBounds = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

/** The area of `track`, as fractions of `map`: both are on-screen rectangles */
export const splitterBounds = (
  map: DOMRectReadOnly,
  track: DOMRectReadOnly
): SplitterBounds => ({
  left: (track.left - map.left) / map.width,
  right: (track.right - map.left) / map.width,
  top: (track.top - map.top) / map.height,
  bottom: (track.bottom - map.top) / map.height
});

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Holds the map still while the splitter's dragged over it */
export const startMovingSplitter = (terria: Terria): void =>
  terria.currentViewer.pauseMapInteraction();

export const stopMovingSplitter = (terria: Terria): void =>
  terria.currentViewer.resumeMapInteraction();

/**
 * Moves the split line across, and its handle along it, by fractions of the
 * map's width and height, inside the bounds
 */
export const moveSplitter = action(
  (terria: Terria, by: { x: number; y: number }, bounds: SplitterBounds) => {
    terria.splitPosition = clamp(
      terria.splitPosition + by.x,
      bounds.left,
      bounds.right
    );
    terria.splitPositionVertical = clamp(
      terria.splitPositionVertical + by.y,
      bounds.top,
      bounds.bottom
    );
  }
);

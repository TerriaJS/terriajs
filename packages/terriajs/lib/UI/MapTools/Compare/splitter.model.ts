import type Terria from "../../../Models/Terria";
import { SPLITTER_TOOL_ID } from "../../../ViewModels/MapNavigation/splitter";
import { isElementShown } from "../../elements";

/** Whether the map can be split, and its config leaves the compare toggle shown */
export const isSplitterShown = (terria: Terria): boolean =>
  terria.currentViewer.canShowSplitter &&
  isElementShown(terria, SPLITTER_TOOL_ID);

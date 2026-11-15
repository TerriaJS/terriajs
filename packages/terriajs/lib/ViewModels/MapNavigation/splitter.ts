import { action } from "mobx";
import type Terria from "../../Models/Terria";
import type ViewState from "../../ReactViewModels/ViewState";

/** The map navigation's compare toggle, as an item and an element to hide */
export const SPLITTER_TOOL_ID = "split-tool";

/** The difference tool compares in its own way, so the splitter waits for it to close */
export const isSplitterDisabled = (viewState: ViewState): boolean =>
  viewState.isToolOpen && viewState.currentTool?.toolName === "Difference";

/** Splits the map for side-by-side comparison, or joins it again */
export const setSplitterShown = action(
  (terria: Terria, shown: boolean): void => {
    terria.showSplitter = shown;
  }
);

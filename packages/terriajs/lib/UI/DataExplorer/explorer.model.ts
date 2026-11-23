import { action } from "mobx";
import type ViewState from "../../ReactViewModels/ViewState";

/** Shows a section of the explorer: the data catalogue or the user's own data */
export const showExplorerSection = action(
  (viewState: ViewState, category: string): void => {
    viewState.activeTabCategory = category;
  }
);

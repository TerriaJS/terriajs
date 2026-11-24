import { runInAction } from "mobx";
import type Terria from "../../Models/Terria";
import type ViewState from "../../ReactViewModels/ViewState";

/** Whether the story editor is open, beside the map */
export const isStoryEditorOpen = (viewState: ViewState): boolean =>
  viewState.storyBuilderShown;

/** Opens the story editor, or closes it */
export const setStoryEditorOpen = (
  viewState: ViewState,
  isOpen: boolean
): void => {
  runInAction(() => {
    viewState.storyBuilderShown = isOpen;
  });
};

/** How many scenes the map's story has */
export const sceneCount = (terria: Terria): number => terria.stories.length;

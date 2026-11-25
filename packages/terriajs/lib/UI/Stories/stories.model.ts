import { moveItems } from "@terria/design-system";
import { action, runInAction } from "mobx";
import type { DroppableCollectionReorderEvent } from "react-aria-components";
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

/** A scene as the story editor lists it */
export type StoryScene = {
  id: string;
  title: string;
  /** Its text without its markup, for a glance at what it says */
  summary: string;
};

// Ends of blocks and line breaks read as spaces between their words
const BLOCKS = "p, div, li, br, h1, h2, h3, h4, h5, h6, blockquote, tr";

const plainText = (html: string): string => {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  for (const block of body.querySelectorAll(BLOCKS)) block.after(" ");
  return (body.textContent ?? "").trim();
};

/** The story's scenes, in its order */
export const storyScenes = (terria: Terria): StoryScene[] =>
  terria.stories.map(({ id, title, text }) => ({
    id,
    title,
    summary: plainText(text)
  }));

/** Moves scenes to where they were dropped in the story's order */
export const reorderScenes = action(
  (terria: Terria, event: DroppableCollectionReorderEvent): void => {
    terria.stories = moveItems(terria.stories, event.keys, event.target);
  }
);

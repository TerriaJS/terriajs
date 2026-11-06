import type Terria from "../Models/Terria";

/**
 * Whether the map's config leaves a part of the UI shown, by its element id.
 * Everything is, unless its entry in the config's `elements` says
 * `visible: false`
 */
export const isElementShown = (terria: Terria, id: string): boolean =>
  terria.elements.get(id)?.visible !== false;

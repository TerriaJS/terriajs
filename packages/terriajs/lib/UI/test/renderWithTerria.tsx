import type { ReactElement } from "react";
import { render } from "vitest-browser-react";
import type Terria from "../../Models/Terria";
import { ViewStateProvider } from "../../ReactViewModels/ViewStateContext";
import { createTerria } from "./terria";

/**
 * Renders `ui` with a real Terria and ViewState, set up first by `configure`,
 * for a feature that needs no map
 */
export const renderWithTerria = async (
  ui: ReactElement,
  configure: (terria: Terria) => void = () => {}
) => {
  const { terria, viewState } = createTerria();
  configure(terria);
  const screen = await render(
    <ViewStateProvider viewState={viewState}>{ui}</ViewStateProvider>
  );
  return { terria, viewState, screen };
};

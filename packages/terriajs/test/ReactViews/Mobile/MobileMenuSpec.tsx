import Terria from "../../../lib/Models/Terria";
import ViewState from "../../../lib/ReactViewModels/ViewState";
import MobileMenu from "../../../lib/ReactViews/Mobile/MobileMenu";
import { renderWithContexts } from "../withContext";

describe("MobileMenu", function () {
  let terria: Terria;
  let viewState: ViewState;

  beforeEach(function () {
    terria = new Terria({
      baseUrl: "./"
    });
    viewState = new ViewState({
      terria
    });
    viewState.mobileMenuVisible = true;
  });

  it("does not warn about a missing required allBaseMaps prop", function () {
    const errors: unknown[][] = [];
    const originalError = console.error;
    const originalWarn = console.warn;
    console.error = (...args: unknown[]) => {
      errors.push(args);
    };
    console.warn = (...args: unknown[]) => {
      errors.push(args);
    };

    try {
      renderWithContexts(
        <MobileMenu
          viewState={viewState}
          terria={terria}
          menuItems={[]}
          menuLeftItems={[]}
        />,
        viewState
      );
    } finally {
      console.error = originalError;
      console.warn = originalWarn;
    }

    const mentioned = errors.some((args) =>
      args.some((arg) => String(arg).includes("allBaseMaps"))
    );
    expect(mentioned).toBe(false);
  });
});

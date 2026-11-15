import Terria from "../../../lib/Models/Terria";
import ViewState from "../../../lib/ReactViewModels/ViewState";
import {
  isSplitterDisabled,
  setSplitterShown
} from "../../../lib/ViewModels/MapNavigation/splitter";

describe("splitter", function () {
  let terria: Terria;
  let viewState: ViewState;

  const openTool = (toolName: string) =>
    viewState.openTool({ toolName, getToolComponent: () => () => null });

  beforeEach(function () {
    terria = new Terria({ baseUrl: "./" });
    viewState = new ViewState({ terria });
  });

  describe("isSplitterDisabled", function () {
    it("is false while no tool is open", function () {
      expect(isSplitterDisabled(viewState)).toBe(false);
    });

    it("is true while the difference tool is open", function () {
      openTool("Difference");
      expect(isSplitterDisabled(viewState)).toBe(true);
    });

    it("is false while another tool is open", function () {
      openTool("Measure");
      expect(isSplitterDisabled(viewState)).toBe(false);
    });

    it("is false again once the difference tool closes", function () {
      openTool("Difference");
      viewState.closeTool();
      expect(isSplitterDisabled(viewState)).toBe(false);
    });
  });

  describe("setSplitterShown", function () {
    it("splits the map, and joins it again", function () {
      setSplitterShown(terria, true);
      expect(terria.showSplitter).toBe(true);

      setSplitterShown(terria, false);
      expect(terria.showSplitter).toBe(false);
    });
  });
});

import { runInAction } from "mobx";
import { MeasureTool } from "../../lib/ReactViews/Map/MapNavigation/Items/MeasureTool";
import Terria from "../../lib/Models/Terria";

describe("MeasureTool", function () {
  let terria: Terria;
  let measureTool: MeasureTool;

  beforeEach(function () {
    terria = new Terria({
      baseUrl: "./"
    });
    measureTool = new MeasureTool({ terria, onClose: () => {} });
  });

  it("measures while it's active", function () {
    measureTool.activate();
    expect(measureTool.active).toBe(true);
    expect(terria.mapInteractionModeStack.length).toEqual(1);

    measureTool.deactivate();
    expect(measureTool.active).toBe(false);
    expect(terria.mapInteractionModeStack.length).toEqual(0);
  });

  it("is no longer active once the map's message for it is closed", function () {
    measureTool.activate();
    terria.mapInteractionModeStack[0].onCancel?.();
    expect(measureTool.active).toBe(false);
  });

  it("is not active while it's disabled", function () {
    measureTool.activate();
    runInAction(() => {
      measureTool.disabled = true;
    });
    expect(measureTool.active).toBe(false);
  });
});

import { fireEvent, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import UrlTemplateImageryCatalogItem from "../../../../lib/Models/Catalog/CatalogItems/UrlTemplateImageryCatalogItem";
import { ConfigStrata } from "../../../../lib/Models/Config/TerriaConfig";
import CommonStrata from "../../../../lib/Models/Definition/CommonStrata";
import Terria from "../../../../lib/Models/Terria";
import ViewerMode from "../../../../lib/Models/ViewerMode";
import ViewState from "../../../../lib/ReactViewModels/ViewState";
import GroundTransparencySlider from "../../../../lib/ReactViews/Map/Panels/GroundTransparencySlider";
import { renderWithContexts } from "../../withContext";

const KEY_RIGHT = 39;
const KEY_END = 35;
const KEY_HOME = 36;

describe("GroundTransparencySlider", function () {
  let terria: Terria;
  let viewState: ViewState;

  beforeEach(function () {
    terria = new Terria({ baseUrl: "./" });
    viewState = new ViewState({ terria });
    runInAction(() => {
      terria.mainViewer.viewerMode = ViewerMode.Cesium;
    });
  });

  function renderSlider() {
    renderWithContexts(<GroundTransparencySlider />, viewState);
    return screen.queryByRole("slider");
  }

  it("starts solid, at 0% transparency", function () {
    expect(terria.globeTranslucency).toBe(0);
    expect(renderSlider()?.getAttribute("aria-valuenow")).toBe("0");
  });

  it("shows the globe translucency as a percentage", function () {
    runInAction(() => {
      terria.globeTranslucency = 0.71;
    });
    expect(renderSlider()?.getAttribute("aria-valuenow")).toBe("71");
  });

  it("makes the ground more see-through as the slider moves right", function () {
    const handle = renderSlider()!;

    fireEvent.keyDown(handle, { keyCode: KEY_RIGHT });
    expect(terria.globeTranslucency).toBeCloseTo(0.01, 10);

    fireEvent.keyDown(handle, { keyCode: KEY_END });
    expect(terria.globeTranslucency).toBe(1);
    expect(handle.getAttribute("aria-valuenow")).toBe("100");

    fireEvent.keyDown(handle, { keyCode: KEY_HOME });
    expect(terria.globeTranslucency).toBe(0);
    expect(handle.getAttribute("aria-valuenow")).toBe("0");
  });

  it("leaves the basemap's opacity alone", async function () {
    const baseMap = new UrlTemplateImageryCatalogItem("base-map", terria);
    baseMap.setTrait(CommonStrata.user, "url", "base-map/{z}/{x}/{y}.png");
    baseMap.setTrait(CommonStrata.user, "opacity", 0.6);
    await terria.mainViewer.setBaseMap(baseMap);

    fireEvent.keyDown(renderSlider()!, { keyCode: KEY_END });

    expect(terria.globeTranslucency).toBe(1);
    expect(baseMap.opacity).toBe(0.6);
  });

  it("is hidden in 2D", function () {
    runInAction(() => {
      terria.mainViewer.viewerMode = ViewerMode.Leaflet;
    });
    expect(renderSlider()).toBeNull();
  });

  it("is hidden when the disableBaseMapOpacityControl config parameter is set", function () {
    runInAction(() => {
      terria.configParameters.update(ConfigStrata.user, {
        disableBaseMapOpacityControl: true
      });
    });
    expect(renderSlider()).toBeNull();
  });
});

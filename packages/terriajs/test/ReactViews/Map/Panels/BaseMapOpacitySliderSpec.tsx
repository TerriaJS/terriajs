import { fireEvent, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import CommonStrata from "../../../../lib/Models/Definition/CommonStrata";
import UrlTemplateImageryCatalogItem from "../../../../lib/Models/Catalog/CatalogItems/UrlTemplateImageryCatalogItem";
import Terria from "../../../../lib/Models/Terria";
import ViewState from "../../../../lib/ReactViewModels/ViewState";
import BaseMapOpacitySlider from "../../../../lib/ReactViews/Map/Panels/BaseMapOpacitySlider";
import { renderWithContexts } from "../../withContext";

const KEY_RIGHT = 39;
const KEY_END = 35;
const KEY_HOME = 36;

describe("BaseMapOpacitySlider", function () {
  let terria: Terria;
  let viewState: ViewState;
  let baseMap: UrlTemplateImageryCatalogItem;

  beforeEach(async function () {
    terria = new Terria({ baseUrl: "./" });
    viewState = new ViewState({ terria });
    baseMap = new UrlTemplateImageryCatalogItem("base-map", terria);
    baseMap.setTrait(CommonStrata.user, "url", "base-map/{z}/{x}/{y}.png");
    await terria.mainViewer.setBaseMap(baseMap);
  });

  function setOpacity(opacity: number) {
    runInAction(() => baseMap.setTrait(CommonStrata.user, "opacity", opacity));
  }

  function renderSlider() {
    renderWithContexts(<BaseMapOpacitySlider />, viewState);
    return screen.getByRole("slider");
  }

  it("shows a fully opaque base map as 0% transparency", function () {
    setOpacity(1);
    expect(renderSlider().getAttribute("aria-valuenow")).toBe("0");
  });

  it("shows the base map's opacity as its inverse transparency", function () {
    setOpacity(0.29);
    expect(renderSlider().getAttribute("aria-valuenow")).toBe("71");
  });

  it("makes the base map more see-through as the slider moves right", function () {
    setOpacity(1);
    const handle = renderSlider();

    fireEvent.keyDown(handle, { keyCode: KEY_RIGHT });
    expect(baseMap.opacity).toBeCloseTo(0.99, 10);

    fireEvent.keyDown(handle, { keyCode: KEY_END });
    expect(baseMap.opacity).toBe(0);
    expect(handle.getAttribute("aria-valuenow")).toBe("100");

    fireEvent.keyDown(handle, { keyCode: KEY_HOME });
    expect(baseMap.opacity).toBe(1);
    expect(handle.getAttribute("aria-valuenow")).toBe("0");
  });
});

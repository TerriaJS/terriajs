import { act } from "@testing-library/react";
import Cartesian3 from "terriajs-cesium/Source/Core/Cartesian3";
import Cartographic from "terriajs-cesium/Source/Core/Cartographic";
import Ellipsoid from "terriajs-cesium/Source/Core/Ellipsoid";
import CesiumEvent from "terriajs-cesium/Source/Core/Event";
import Matrix4 from "terriajs-cesium/Source/Core/Matrix4";
import Ray from "terriajs-cesium/Source/Core/Ray";
import Terria from "../../../../lib/Models/Terria";
import ViewState from "../../../../lib/ReactViewModels/ViewState";
import { DistanceLegend } from "../../../../lib/ReactViews/Map/BottomBar/DistanceLegend";
import { renderWithContexts } from "../../withContext";

// How the scale follows the map is in ScaleBarSpec: this is the legend showing it
describe("DistanceLegend", function () {
  let terria: Terria;
  let viewState: ViewState;
  let scene: {
    postRender: CesiumEvent;
    canvas: { clientWidth: number; clientHeight: number };
    camera: { viewMatrix: Matrix4; getPickRay: () => Ray };
    globe: {
      ellipsoid: Ellipsoid;
      pick: jasmine.Spy<() => Cartesian3 | undefined>;
    };
  };
  let positions: Cartesian3[];

  const legendText = (container: HTMLElement) =>
    container.querySelector(".tjs-legend__distanceLegend")?.textContent;

  const renderFrame = () =>
    act(() => {
      scene.postRender.raiseEvent(scene);
    });

  beforeEach(function () {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 0, 1));

    terria = new Terria();
    viewState = new ViewState({ terria });

    // Two points ~1km apart, i.e. 1km per pixel.
    positions = [
      Ellipsoid.WGS84.cartographicToCartesian(
        Cartographic.fromDegrees(149.0, -35.0)
      ),
      Ellipsoid.WGS84.cartographicToCartesian(
        Cartographic.fromDegrees(149.011, -35.0)
      )
    ];
    let next = 0;
    scene = {
      postRender: new CesiumEvent(),
      canvas: { clientWidth: 800, clientHeight: 600 },
      camera: {
        viewMatrix: Matrix4.clone(Matrix4.IDENTITY),
        getPickRay: () => new Ray()
      },
      globe: {
        ellipsoid: Ellipsoid.WGS84,
        pick: jasmine
          .createSpy("pick")
          .and.callFake(() => positions[next++ % 2])
      }
    };
    spyOnProperty(terria, "cesium", "get").and.returnValue({ scene } as any);
  });

  afterEach(function () {
    jasmine.clock().uninstall();
  });

  it("shows the scale for the current view", function () {
    const { container } = renderWithContexts(<DistanceLegend />, viewState);
    renderFrame();
    expect(legendText(container)).toBe("100 km");
  });

  it("stops listening when unmounted", function () {
    const { unmount } = renderWithContexts(<DistanceLegend />, viewState);
    unmount();
    expect(scene.postRender.numberOfListeners).toBe(0);
  });
});

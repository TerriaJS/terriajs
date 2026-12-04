import Cartesian3 from "terriajs-cesium/Source/Core/Cartesian3";
import Cartographic from "terriajs-cesium/Source/Core/Cartographic";
import CesiumMath from "terriajs-cesium/Source/Core/Math";
import Camera from "terriajs-cesium/Source/Scene/Camera";
import supportsWebGL from "../../../lib/Core/supportsWebGL";
import CesiumKeyboardNavigation from "../../../lib/Map/Cesium/CesiumKeyboardNavigation";
import Cesium from "../../../lib/Models/Cesium";
import Terria from "../../../lib/Models/Terria";
import { setViewerMode } from "../../../lib/Models/ViewerMode";

const describeIfSupported = supportsWebGL() ? describe : xdescribe;

describeIfSupported("CesiumKeyboardNavigation", function () {
  let cesium: Cesium;
  let camera: Camera;
  let navigation: CesiumKeyboardNavigation;
  let container: HTMLElement;
  let mapContainer: HTMLElement;

  beforeEach(async function () {
    const terria = new Terria();
    setViewerMode("3dsmooth", terria.mainViewer);
    mapContainer = document.createElement("div");
    document.body.appendChild(mapContainer);
    terria.mainViewer.attach(mapContainer);
    await terria.mainViewer.viewerLoadPromise;
    cesium = terria.cesium!;
    camera = cesium.scene.camera;
    navigation = cesium.keyboardNavigation;
    container = cesium.cesiumWidget.container as HTMLElement;
  });

  afterEach(function () {
    cesium.terriaViewer.destroy();
    mapContainer.remove();
  });

  function setView(heading: number, pitch: number, height = 1000) {
    camera.setView({
      destination: Cartesian3.fromDegrees(144.96, -37.81, height),
      orientation: {
        heading: CesiumMath.toRadians(heading),
        pitch: CesiumMath.toRadians(pitch),
        roll: 0
      }
    });
  }

  function cartographic() {
    return Cartographic.clone(camera.positionCartographic);
  }

  function keyEvent(
    type: "keydown" | "keyup",
    code: string,
    init: KeyboardEventInit = {}
  ) {
    return new KeyboardEvent(type, {
      code,
      bubbles: true,
      cancelable: true,
      ...init
    });
  }

  function tick() {
    cesium.cesiumWidget.clock.onTick.raiseEvent(cesium.cesiumWidget.clock);
  }

  it("makes the map focusable", function () {
    expect(container.tabIndex).toBe(0);
  });

  describe("focus", function () {
    let canvas: HTMLCanvasElement;

    beforeEach(function () {
      canvas = cesium.cesiumWidget.canvas;
      // A synthetic pointer has no active pointer for Cesium to capture
      spyOn(canvas, "setPointerCapture");
    });

    it("takes focus when the map is pressed", function () {
      canvas.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));

      expect(document.activeElement).toBe(container);
    });

    it("takes focus back on mousedown after Firefox clears it", function () {
      canvas.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      container.blur();

      canvas.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

      expect(document.activeElement).toBe(container);
    });

    it("leaves focus on a control inside the map", function () {
      const button = document.createElement("button");
      container.appendChild(button);
      button.focus();

      button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      button.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

      expect(document.activeElement).toBe(button);
    });
  });

  describe("pan", function () {
    it("keeps the view direction and height", function () {
      setView(30, -45);
      const start = cartographic();
      const { heading, pitch, roll } = camera;

      navigation.pan(["forward", "right"], 500);

      expect(camera.heading).toBeCloseTo(heading, 6);
      expect(camera.pitch).toBeCloseTo(pitch, 6);
      expect(camera.roll).toBeCloseTo(roll, 6);
      expect(camera.positionCartographic.height).toBeCloseTo(start.height, 3);
    });

    it("moves the given distance along the ground", function () {
      setView(30, -45);
      const start = Cartesian3.clone(camera.position);

      navigation.pan(["forward"], 500);

      expect(Cartesian3.distance(start, camera.position)).toBeCloseTo(500, 0);
    });

    it("moves forward in the direction of the view", function () {
      setView(0, -45);
      const start = cartographic();

      navigation.pan(["forward"], 500);

      expect(camera.positionCartographic.latitude).toBeGreaterThan(
        start.latitude
      );
      expect(camera.positionCartographic.longitude).toBeCloseTo(
        start.longitude,
        8
      );
    });

    it("moves right across the view", function () {
      setView(0, -45);
      const start = cartographic();

      navigation.pan(["right"], 500);

      expect(camera.positionCartographic.longitude).toBeGreaterThan(
        start.longitude
      );
      expect(camera.positionCartographic.latitude).toBeCloseTo(
        start.latitude,
        8
      );
    });

    it("moves forward towards the top of the screen when looking straight down", function () {
      setView(0, -90);
      const start = cartographic();

      navigation.pan(["forward"], 500);

      expect(camera.positionCartographic.latitude).toBeGreaterThan(
        start.latitude
      );
    });

    it("doesn't move when opposite movements cancel out", function () {
      setView(30, -45);
      const start = Cartesian3.clone(camera.position);

      navigation.pan(["forward", "backward"], 500);

      expect(Cartesian3.equalsEpsilon(start, camera.position, 1e-9)).toBe(true);
    });
  });

  describe("stepDistance", function () {
    it("scales with the height above the ground", function () {
      setView(0, -45, 1000);
      const high = navigation.stepDistance(1, false);
      setView(0, -45, 100);
      const low = navigation.stepDistance(1, false);

      expect(high).toBeCloseTo(low * 10, 3);
    });

    it("goes further while Shift is held", function () {
      setView(0, -45, 1000);

      expect(navigation.stepDistance(1, true)).toBeCloseTo(
        navigation.stepDistance(1, false) * 4,
        3
      );
    });

    it("keeps moving near the ground", function () {
      setView(0, -45, 0.5);

      expect(navigation.stepDistance(1, false)).toBeGreaterThan(0);
    });
  });

  describe("keyboard", function () {
    beforeEach(function () {
      setView(0, -45);
    });

    it("moves the camera while a movement key is held", function () {
      const start = Cartesian3.clone(camera.position);

      container.dispatchEvent(keyEvent("keydown", "ArrowUp"));
      tick();

      expect(Cartesian3.equals(start, camera.position)).toBe(false);
    });

    it("responds to W A S D", function () {
      for (const code of ["KeyW", "KeyA", "KeyS", "KeyD"]) {
        container.dispatchEvent(keyEvent("keydown", code));
        expect(navigation.isMoving).withContext(code).toBe(true);
        container.dispatchEvent(keyEvent("keyup", code));
      }
    });

    it("stops the arrow keys scrolling the page", function () {
      const event = keyEvent("keydown", "ArrowDown");
      container.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(true);
    });

    it("stops moving when the key is released", function () {
      container.dispatchEvent(keyEvent("keydown", "ArrowUp"));
      container.dispatchEvent(keyEvent("keyup", "ArrowUp"));

      expect(navigation.isMoving).toBe(false);
    });

    it("stops moving when the map loses focus", function () {
      container.dispatchEvent(keyEvent("keydown", "ArrowUp"));
      container.dispatchEvent(new FocusEvent("blur"));

      expect(navigation.isMoving).toBe(false);
    });

    it("ignores keys pressed with a shortcut modifier", function () {
      container.dispatchEvent(keyEvent("keydown", "KeyW", { ctrlKey: true }));
      container.dispatchEvent(keyEvent("keydown", "KeyD", { metaKey: true }));

      expect(navigation.isMoving).toBe(false);
    });

    it("ignores typing in a field", function () {
      const input = document.createElement("input");
      container.appendChild(input);

      input.dispatchEvent(keyEvent("keydown", "KeyW"));

      expect(navigation.isMoving).toBe(false);
    });

    it("ignores keys that don't move the map", function () {
      container.dispatchEvent(keyEvent("keydown", "KeyQ"));

      expect(navigation.isMoving).toBe(false);
    });

    it("is disabled while pedestrian mode controls the camera", function () {
      cesium.scene.screenSpaceCameraController.enableTranslate = false;

      container.dispatchEvent(keyEvent("keydown", "ArrowUp"));

      expect(navigation.isMoving).toBe(false);
    });

    it("is disabled while map interaction is paused", function () {
      cesium.pauseMapInteraction();

      container.dispatchEvent(keyEvent("keydown", "ArrowUp"));

      expect(navigation.isMoving).toBe(false);
    });

    it("stops listening when the map is destroyed", function () {
      navigation.destroy();

      container.dispatchEvent(keyEvent("keydown", "ArrowUp"));

      expect(navigation.isMoving).toBe(false);
    });
  });
});

import Cartesian3 from "terriajs-cesium/Source/Core/Cartesian3";
import Cartographic from "terriajs-cesium/Source/Core/Cartographic";
import Matrix4 from "terriajs-cesium/Source/Core/Matrix4";
import Scene from "terriajs-cesium/Source/Scene/Scene";
import type Cesium from "../../Models/Cesium";
import {
  HORIZONTAL_MOVEMENT_KEYS,
  HorizontalMovement,
  hasShortcutModifier,
  isEditableTarget
} from "../KeyboardMovement";
import projectVectorToSurface from "./projectVectorToSurface";

/** Distance moved per second, as a fraction of the camera's height above the ground. */
const SPEED = 0.5;

/** How much further each step goes while Shift is held. */
const FAST_MULTIPLIER = 4;

/** Height above the ground used for speed near the surface, so movement never stalls. */
const MIN_HEIGHT_ABOVE_GROUND = 10;

/** Longest frame accounted for, so a slow frame doesn't jump the camera. */
const MAX_FRAME_SECONDS = 0.1;

const DEFAULT_FRAME_SECONDS = 1 / 30;

/**
 * Pans the Cesium camera with the arrow and WASD keys while the map has
 * focus, keeping the view direction (heading, pitch and roll) and height.
 * Holding Shift moves further. Steps scale with the camera's height above
 * the ground.
 */
export default class CesiumKeyboardNavigation {
  private readonly heldKeys = new Set<string>();
  private fast = false;
  private lastTickTime: number | undefined;
  private readonly removeListeners: () => void;

  constructor(readonly cesium: Cesium) {
    const container = cesium.cesiumWidget.container as HTMLElement;

    // Make the map focusable, like Leaflet's keyboard handler does
    if (container.tabIndex < 0) container.tabIndex = 0;

    // Cesium prevents the default on mousedown, so the map never takes focus on its own.
    // Firefox also moves focus off the map just before mousedown (the canvas isn't
    // focusable), so focus again on mousedown; pointerdown covers touch and pen.
    // Only presses on the map itself, so links and controls inside the container keep focus.
    const canvas = cesium.cesiumWidget.canvas;
    const focusMap = (ev: Event) => {
      if (ev.target === canvas && document.activeElement !== container)
        container.focus({ preventScroll: true });
    };
    const onKeyDown = (ev: KeyboardEvent) => this.onKeyDown(ev);
    const onKeyUp = (ev: KeyboardEvent) => this.onKeyUp(ev);
    const onBlur = () => this.heldKeys.clear();

    container.addEventListener("pointerdown", focusMap);
    container.addEventListener("mousedown", focusMap);
    container.addEventListener("keydown", onKeyDown);
    container.addEventListener("keyup", onKeyUp);
    container.addEventListener("blur", onBlur);
    const removeTickListener =
      cesium.cesiumWidget.clock.onTick.addEventListener(() => this.onTick());

    this.removeListeners = () => {
      container.removeEventListener("pointerdown", focusMap);
      container.removeEventListener("mousedown", focusMap);
      container.removeEventListener("keydown", onKeyDown);
      container.removeEventListener("keyup", onKeyUp);
      container.removeEventListener("blur", onBlur);
      removeTickListener();
    };
  }

  private get scene(): Scene {
    return this.cesium.scene;
  }

  /**
   * False while something else controls the camera: pedestrian mode, a
   * paused map interaction (e.g. drawing), or a camera locked to a target.
   */
  get isEnabled(): boolean {
    const controller = this.scene.screenSpaceCameraController;
    return (
      controller.enableInputs &&
      controller.enableTranslate &&
      Matrix4.equals(this.scene.camera.transform, Matrix4.IDENTITY)
    );
  }

  get isMoving(): boolean {
    return this.heldKeys.size > 0;
  }

  private onKeyDown(ev: KeyboardEvent) {
    this.fast = ev.shiftKey;
    if (hasShortcutModifier(ev) || isEditableTarget(ev.target)) return;
    if (HORIZONTAL_MOVEMENT_KEYS[ev.code] === undefined || !this.isEnabled)
      return;

    // Stop the arrow keys scrolling the page
    ev.preventDefault();
    if (!this.isMoving) {
      this.scene.camera.cancelFlight();
      this.lastTickTime = undefined;
    }
    this.heldKeys.add(ev.code);
    this.cesium.notifyRepaintRequired();
  }

  private onKeyUp(ev: KeyboardEvent) {
    this.fast = ev.shiftKey;
    this.heldKeys.delete(ev.code);
  }

  private onTick() {
    if (!this.isMoving || !this.isEnabled) return;

    const now = performance.now();
    const seconds =
      this.lastTickTime === undefined
        ? DEFAULT_FRAME_SECONDS
        : Math.min((now - this.lastTickTime) / 1000, MAX_FRAME_SECONDS);
    this.lastTickTime = now;

    const movements = [...this.heldKeys].map(
      (code) => HORIZONTAL_MOVEMENT_KEYS[code]
    );
    this.pan(movements, this.stepDistance(seconds, this.fast));
    this.cesium.notifyRepaintRequired();
  }

  /**
   * Distance in metres to move over `seconds`, proportional to the camera's
   * height above the ground.
   */
  stepDistance(seconds: number, fast: boolean): number {
    const cartographic = this.scene.camera.positionCartographic;
    const groundHeight = this.scene.globe.getHeight(cartographic) ?? 0;
    const heightAboveGround = Math.max(
      cartographic.height - groundHeight,
      MIN_HEIGHT_ABOVE_GROUND
    );
    return heightAboveGround * SPEED * seconds * (fast ? FAST_MULTIPLIER : 1);
  }

  /**
   * Moves the camera `distance` metres parallel to the surface in the
   * combined direction of `movements`, keeping its height and view direction.
   */
  pan(movements: readonly HorizontalMovement[], distance: number): void {
    const camera = this.scene.camera;
    const ellipsoid = this.scene.globe.ellipsoid;

    const surfaceNormal = ellipsoid.geodeticSurfaceNormal(
      camera.position,
      new Cartesian3()
    );
    const right = Cartesian3.normalize(
      projectVectorToSurface(camera.right, camera.position, ellipsoid),
      new Cartesian3()
    );
    // Derived from right rather than camera.direction so it still points up
    // the screen when looking straight down
    const forward = Cartesian3.cross(surfaceNormal, right, new Cartesian3());

    const offset = new Cartesian3();
    for (const movement of new Set(movements)) {
      const axis =
        movement === "forward" || movement === "backward" ? forward : right;
      const sign = movement === "backward" || movement === "left" ? -1 : 1;
      Cartesian3.add(
        offset,
        Cartesian3.multiplyByScalar(axis, sign, new Cartesian3()),
        offset
      );
    }
    if (Cartesian3.equalsEpsilon(offset, Cartesian3.ZERO, 1e-9)) return;

    Cartesian3.multiplyByScalar(
      Cartesian3.normalize(offset, offset),
      distance,
      offset
    );

    const height = camera.positionCartographic.height;
    const destination = Cartographic.fromCartesian(
      Cartesian3.add(camera.position, offset, new Cartesian3()),
      ellipsoid
    );
    if (destination === undefined) return;
    destination.height = height;

    camera.setView({
      destination: Cartographic.toCartesian(destination, ellipsoid),
      orientation: {
        heading: camera.heading,
        pitch: camera.pitch,
        roll: camera.roll
      }
    });
  }

  destroy(): void {
    this.removeListeners();
    this.heldKeys.clear();
  }
}

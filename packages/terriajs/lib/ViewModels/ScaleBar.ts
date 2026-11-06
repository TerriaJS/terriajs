import type L from "leaflet";
import debounce from "lodash-es/debounce";
import {
  autorun,
  computed,
  makeObservable,
  observable,
  runInAction,
  untracked
} from "mobx";
import Cartesian2 from "terriajs-cesium/Source/Core/Cartesian2";
import EllipsoidGeodesic from "terriajs-cesium/Source/Core/EllipsoidGeodesic";
import Matrix4 from "terriajs-cesium/Source/Core/Matrix4";
import Scene from "terriajs-cesium/Source/Scene/Scene";
import isDefined from "../Core/isDefined";
import Terria from "../Models/Terria";

const MAX_BAR_WIDTH = 100;

const DISTANCES = [
  1, 2, 3, 5, 10, 20, 30, 50, 100, 200, 300, 500, 1000, 2000, 3000, 5000, 10000,
  20000, 30000, 50000, 100000, 200000, 300000, 500000, 1000000, 2000000,
  3000000, 5000000, 10000000, 20000000, 30000000, 50000000
];

type Bar = { label: string; width: number };

/** The longest round distance whose bar is under 100 pixels, its label, and its bar's width in pixels */
export const scaleBar = (metresPerPixel: number): Bar | undefined => {
  const distance = DISTANCES.filter(
    (metres) => metres / metresPerPixel < MAX_BAR_WIDTH
  ).at(-1);
  if (!isDefined(distance)) {
    return undefined;
  }
  return {
    label: distance >= 1000 ? `${distance / 1000} km` : `${distance} m`,
    width: distance / metresPerPixel
  };
};

const geodesic = new EllipsoidGeodesic();

// The distance between two pixels at the bottom centre of the globe's view
const cesiumMetresPerPixel = (scene: Scene): number | undefined => {
  const width = scene.canvas.clientWidth;
  const height = scene.canvas.clientHeight;
  const left = scene.camera.getPickRay(
    new Cartesian2((width / 2) | 0, height - 1)
  );
  const right = scene.camera.getPickRay(
    new Cartesian2((1 + width / 2) | 0, height - 1)
  );
  if (!isDefined(left) || !isDefined(right)) {
    return undefined;
  }
  const leftPosition = scene.globe.pick(left, scene);
  const rightPosition = scene.globe.pick(right, scene);
  if (!isDefined(leftPosition) || !isDefined(rightPosition)) {
    return undefined;
  }
  geodesic.setEndPoints(
    scene.globe.ellipsoid.cartesianToCartographic(leftPosition),
    scene.globe.ellipsoid.cartesianToCartographic(rightPosition)
  );
  return geodesic.surfaceDistance;
};

// The distance across 100 pixels at the middle of the map's height, per pixel
const leafletMetresPerPixel = (map: L.Map): number => {
  const halfHeight = map.getSize().y / 2;
  return (
    map
      .containerPointToLatLng([0, halfHeight])
      .distanceTo(map.containerPointToLatLng([MAX_BAR_WIDTH, halfHeight])) /
    MAX_BAR_WIDTH
  );
};

/** The map's scale, as a bar of a round distance */
export class ScaleBar {
  @observable private metresPerPixel: number | undefined = undefined;

  constructor(private readonly terria: Terria) {
    makeObservable(this);
  }

  @computed
  get bar(): Bar | undefined {
    return isDefined(this.metresPerPixel)
      ? scaleBar(this.metresPerPixel)
      : undefined;
  }

  /**
   * Follows the map's view, across changes between 2D and 3D, until the
   * returned function is called. With once, measures the view as it is, for a
   * printout
   */
  follow({ once = false }: { once?: boolean } = {}): () => void {
    let stopViewer: (() => void) | undefined;
    const stopFollowing = autorun(() => {
      stopViewer?.();
      const { cesium, leaflet } = this.terria;
      stopViewer = untracked(() => {
        if (cesium) {
          return this.followCesium(cesium.scene, once);
        }
        return leaflet ? this.followLeaflet(leaflet.map, once) : undefined;
      });
    });
    return () => {
      stopFollowing();
      stopViewer?.();
    };
  }

  /** Returns false if the globe could not be picked, so the caller retries */
  private measure(metresPerPixel: number | undefined): boolean {
    runInAction(() => {
      this.metresPerPixel = metresPerPixel;
      if (isDefined(metresPerPixel)) {
        this.terria.mainViewer.scale = metresPerPixel;
      }
    });
    return isDefined(metresPerPixel);
  }

  private followCesium(scene: Scene, once: boolean): () => void {
    if (once) {
      let removePostRender: (() => void) | undefined =
        scene.postRender.addEventListener(() => {
          this.measure(cesiumMetresPerPixel(scene));
          removePostRender?.();
          removePostRender = undefined;
        });
      return () => removePostRender?.();
    }

    // postRender fires every frame while the camera moves, so skip frames
    // where the view hasn't changed since the last successful update and
    // recompute at most every 200ms otherwise.
    let lastView:
      | { viewMatrix: Matrix4; width: number; height: number }
      | undefined;

    const update = debounce(
      () => {
        const view = {
          viewMatrix: Matrix4.clone(scene.camera.viewMatrix),
          width: scene.canvas.clientWidth,
          height: scene.canvas.clientHeight
        };
        lastView = this.measure(cesiumMetresPerPixel(scene)) ? view : undefined;
      },
      200,
      { leading: true, trailing: true, maxWait: 200 }
    );

    const removePostRender = scene.postRender.addEventListener(() => {
      if (
        lastView &&
        scene.canvas.clientWidth === lastView.width &&
        scene.canvas.clientHeight === lastView.height &&
        Matrix4.equals(scene.camera.viewMatrix, lastView.viewMatrix)
      ) {
        return;
      }
      update();
    });

    return () => {
      removePostRender();
      update.cancel();
    };
  }

  private followLeaflet(map: L.Map, once: boolean): (() => void) | undefined {
    const update = () => this.measure(leafletMetresPerPixel(map));
    update();
    if (once) {
      return undefined;
    }
    map.on("zoomend", update);
    map.on("moveend", update);
    return () => {
      map.off("zoomend", update);
      map.off("moveend", update);
    };
  }
}

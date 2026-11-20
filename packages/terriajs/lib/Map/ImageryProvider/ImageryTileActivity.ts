import type { GridLayer, TileEvent } from "leaflet";
import CesiumEvent from "terriajs-cesium/Source/Core/Event";
import ImageryProvider from "terriajs-cesium/Source/Scene/ImageryProvider";

/**
 * Tracks tile loading for imagery providers. The map viewers report tile requests
 * (see `Cesium` and `Leaflet`), so catalog items can tell when the tiles for a
 * provider have loaded without depending on a particular viewer.
 */

interface TileActivity {
  /** Number of tiles requested since tracking started */
  requested: number;
  /** Number of tiles currently loading */
  pending: number;
  /** Time (from `performance.now()`) a tile request last started or finished */
  lastActivity: number;
  /** Raised when a tile request starts or finishes */
  readonly changed: CesiumEvent;
}

const activities = new WeakMap<ImageryProvider, TileActivity>();

export function getTileActivity(provider: ImageryProvider): TileActivity {
  let activity = activities.get(provider);
  if (!activity) {
    activity = {
      requested: 0,
      pending: 0,
      lastActivity: 0,
      changed: new CesiumEvent()
    };
    activities.set(provider, activity);
  }
  return activity;
}

export function tileRequested(provider: ImageryProvider) {
  const activity = getTileActivity(provider);
  activity.requested++;
  activity.pending++;
  activity.lastActivity = performance.now();
  activity.changed.raiseEvent();
}

export function tileFinished(provider: ImageryProvider) {
  const activity = getTileActivity(provider);
  activity.pending = Math.max(0, activity.pending - 1);
  activity.lastActivity = performance.now();
  activity.changed.raiseEvent();
}

/**
 * Report the tile loading of a Leaflet layer that draws `provider`, from the layer's
 * tile events. These are the same for every Leaflet layer class. A tile finishes when it
 * loads or fails, or is aborted or removed before then.
 */
export function trackLeafletTiles(layer: GridLayer, provider: ImageryProvider) {
  const pending = new WeakSet<HTMLElement>();
  layer.on("tileloadstart", (event: TileEvent) => {
    pending.add(event.tile);
    tileRequested(provider);
  });
  layer.on("tileload tileerror tileabort tileunload", (event) => {
    if (pending.delete((event as TileEvent).tile)) tileFinished(provider);
  });
}

const trackedProviders = new WeakSet<ImageryProvider>();

/**
 * Report tile requests made through `provider.requestImage` (used by Cesium).
 * Safe to call more than once - the provider is only wrapped once.
 */
export function trackRequestImage(provider: ImageryProvider) {
  if (trackedProviders.has(provider)) return;
  trackedProviders.add(provider);

  const requestImage = provider.requestImage;
  provider.requestImage = function (
    this: ImageryProvider,
    ...args: Parameters<ImageryProvider["requestImage"]>
  ) {
    const result = requestImage.apply(this, args);
    // Undefined means the request was throttled, so no tile is loading
    if (!result) return result;

    tileRequested(provider);
    Promise.resolve(result).then(
      () => tileFinished(provider),
      () => tileFinished(provider)
    );
    return result;
  } as ImageryProvider["requestImage"];
}

/**
 * Calls `onLoaded` once the tiles requested from `provider` so far have loaded, or after
 * `timeoutMs`. Tiles count as loaded once at least one has been requested, none are pending,
 * and none have started or finished for `quietMs` (Cesium loads coarse tiles before fine
 * ones, so the pending count can briefly reach zero between passes).
 *
 * Each call is independent. Returns a function to cancel.
 */
export function waitForTilesLoaded(
  provider: ImageryProvider,
  options: { quietMs: number; timeoutMs: number },
  onLoaded: () => void
): () => void {
  const activity = getTileActivity(provider);
  let quietTimer: ReturnType<typeof setTimeout> | undefined;

  const check = () => {
    clearTimeout(quietTimer);
    if (activity.requested === 0 || activity.pending > 0) return;
    const quietFor = performance.now() - activity.lastActivity;
    quietTimer = setTimeout(done, Math.max(0, options.quietMs - quietFor));
  };

  const removeListener = activity.changed.addEventListener(check);
  const timeoutTimer = setTimeout(done, options.timeoutMs);

  function cancel() {
    removeListener();
    clearTimeout(quietTimer);
    clearTimeout(timeoutTimer);
  }

  function done() {
    cancel();
    onLoaded();
  }

  check();
  return cancel;
}

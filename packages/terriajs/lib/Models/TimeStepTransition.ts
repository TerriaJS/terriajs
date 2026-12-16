import {
  action,
  IReactionDisposer,
  makeObservable,
  observable,
  onBecomeObserved,
  onBecomeUnobserved,
  reaction,
  runInAction
} from "mobx";
import ImageryProvider from "terriajs-cesium/Source/Scene/ImageryProvider";
import filterOutUndefined from "../Core/filterOutUndefined";
import { waitForTilesLoaded } from "../Map/ImageryProvider/ImageryTileActivity";
import { ImageryParts } from "../ModelMixins/MappableMixin";

/** A time step's tiles count as loaded once none have started or finished loading for this long */
const TILES_QUIET_MS = 150;

export interface CrossFadeSettings {
  readonly enabled: boolean;
  readonly duration: number;
  readonly timeout: number;
}

interface TimeStepTransitionOptions {
  /** The item's current imagery parts. Their alpha is the opacity the layer fades to. */
  current: () => ImageryParts | undefined;
  /** The item's current time step. Only changes of time step cross-fade - other provider
   * changes (eg loading, or a style change) are shown straight away. */
  time: () => string | undefined;
  /** Usually the item's `crossFade` trait */
  settings: () => CrossFadeSettings;
}

/**
 * Cross-fades an item's imagery between time steps. When the current imagery provider
 * changes, the previous one stays on screen until the new provider's tiles have loaded,
 * then they fade.
 *
 * Call `start` when the item's `mapItems` become observed, and `stop` when they become
 * unobserved. While stopped, `mapItems` returns the current parts unchanged.
 *
 * The parts it returns stay the same objects during a fade - only their `alpha` changes -
 * so a fade doesn't recompute the item's `mapItems`.
 */
export default class TimeStepTransition {
  @observable private active = false;
  /** Parts shown for the current provider */
  @observable.ref private current: ImageryParts | undefined;
  /** Parts for the previous provider, shown until `current` has faded in */
  @observable.ref private stale: ImageryParts | undefined;

  /** How far `current` has faded in over `stale` (0 to 1) */
  private progress = 1;
  /** Whether `current`'s tiles have loaded (or we stopped waiting for them) */
  private currentLoaded = false;
  /** Time (from `performance.now()`) `stale` started being kept on screen */
  private staleSince = 0;
  /** Alpha of the item's current parts, which the current layer fades to */
  private targetAlpha = 1;
  /** Time step of `current` */
  private time: string | undefined;
  private disposeReaction: IReactionDisposer | undefined;
  private cancelTransition: (() => void) | undefined;

  constructor(private readonly options: TimeStepTransitionOptions) {
    makeObservable(this);
  }

  /**
   * Create a transition that runs while `model.mapItems` is observed.
   * Call it after `makeObservable(model)`, so `mapItems` is a computed.
   */
  static whileMapItemsObserved(
    model: object,
    options: TimeStepTransitionOptions
  ) {
    const transition = new TimeStepTransition(options);
    onBecomeObserved(model, "mapItems", () => transition.start());
    onBecomeUnobserved(model, "mapItems", () => transition.stop());
    return transition;
  }

  start() {
    if (this.disposeReaction) return;
    this.disposeReaction = reaction(
      () => this.options.current(),
      (parts) => this.update(parts),
      { fireImmediately: true }
    );
  }

  stop() {
    this.disposeReaction?.();
    this.disposeReaction = undefined;
    this.cancel();
    runInAction(() => {
      this.active = false;
      this.current = undefined;
      this.stale = undefined;
      this.progress = 1;
      this.currentLoaded = false;
      this.time = undefined;
    });
  }

  /** Imagery parts to show: the current and stale time steps, plus the item's pre-rendered next time step */
  mapItems(next?: ImageryParts): ImageryParts[] {
    // Always read the item's current parts (even while active), so they're observed in the same
    // derivation as `next`. Items memoise providers with `createTransformer`, which drops a
    // provider once nothing observes it - this keeps the pre-rendered next time step's provider
    // alive when it becomes the current one.
    const currentParts = this.options.current();
    const parts = this.active
      ? filterOutUndefined([this.current, this.stale])
      : filterOutUndefined([currentParts]);
    // The item's parts can already be for a provider `update` hasn't taken on yet: a map's
    // imagery sync can run before the reaction that calls `update`. Keep that provider in, or
    // the map would remove (and destroy) its layer - eg the pre-rendered next time step's, as
    // it becomes the current one. `update` replaces it in the same batch, before a render.
    if (
      this.active &&
      currentParts?.imageryProvider &&
      !parts.some(
        (part) => part.imageryProvider === currentParts.imageryProvider
      )
    ) {
      parts.unshift(currentParts);
    }
    // The next time step can be the stale one, eg after stepping backwards while playing
    if (
      next &&
      !parts.some((part) => part.imageryProvider === next.imageryProvider)
    ) {
      parts.push(next);
    }
    return parts;
  }

  @action
  private update(incoming: ImageryParts | undefined) {
    this.active = true;
    const settings = this.options.settings();
    if (incoming) this.targetAlpha = incoming.alpha;
    const time = this.options.time();
    const timeChanged = time !== this.time;
    this.time = time;

    // Same provider - just update its properties (eg opacity or show)
    if (
      incoming?.imageryProvider &&
      incoming.imageryProvider === this.current?.imageryProvider
    ) {
      this.current.show = incoming.show;
      this.current.clippingRectangle = incoming.clippingRectangle;
      if (this.stale) {
        this.stale.show = incoming.show;
        this.stale.clippingRectangle = incoming.clippingRectangle;
      }
      this.applyAlpha();
      return;
    }

    this.cancel();

    // Back to the time step that is still on screen as the stale one (eg stepping back, then
    // forward again before the new one has loaded): show it straight away, and let it be picked
    if (
      incoming?.imageryProvider &&
      incoming.imageryProvider === this.stale?.imageryProvider
    ) {
      restorePickFeatures(incoming.imageryProvider);
      this.current = this.stale;
      this.current.show = incoming.show;
      this.current.clippingRectangle = incoming.clippingRectangle;
      this.stale = undefined;
      this.currentLoaded = true;
      this.progress = 1;
      this.applyAlpha();
      return;
    }

    // Show it straight away if cross-fading is disabled, nothing is on screen yet, or the time
    // step hasn't changed - unless we are waiting for a provider for a new time step
    const waitingForProvider = !!this.stale && !this.current;
    if (
      !settings.enabled ||
      (!this.current && !this.stale) ||
      (!timeChanged && !waitingForProvider)
    ) {
      this.current = incoming && copyParts(incoming);
      this.currentLoaded = true;
      this.stale = undefined;
      this.progress = 1;
      this.applyAlpha();
      return;
    }

    // Keep showing the newest time step that has loaded, even if it hasn't faded in yet -
    // otherwise playing faster than the fade would keep showing the same old time step
    if (this.current && (this.currentLoaded || !this.stale)) {
      this.stale = this.current;
      this.staleSince = performance.now();
    }
    disablePickFeatures(this.stale?.imageryProvider);
    this.current = incoming && copyParts(incoming);
    this.currentLoaded = false;
    this.progress = 0;
    this.applyAlpha();

    // The timeout counts from when the stale layer was kept, so it isn't kept for longer
    // while the time keeps changing
    const timeout = Math.max(
      0,
      settings.timeout - (performance.now() - this.staleSince)
    );

    if (!this.current?.imageryProvider) {
      // No provider yet (eg it is being created asynchronously).
      // Keep showing the stale layer, but drop it if a provider doesn't arrive in time.
      const timer = setTimeout(
        action(() => {
          this.stale = undefined;
          this.cancelTransition = undefined;
        }),
        timeout
      );
      this.cancelTransition = () => clearTimeout(timer);
      return;
    }

    this.cancelTransition = waitForTilesLoaded(
      this.current.imageryProvider,
      { quietMs: TILES_QUIET_MS, timeoutMs: timeout },
      // Called outside the reaction that started the transition, so it must be an action
      // to read the crossFade traits (computeds) and set observable state
      action(() => {
        this.currentLoaded = true;
        this.cancelTransition = this.fade(settings.duration);
      })
    );
  }

  /** Fade `current` in over `stale`. Returns a function to cancel. */
  private fade(duration: number) {
    const start = performance.now();
    let frame: number;
    const step = action(() => {
      this.progress =
        duration > 0 ? Math.min(1, (performance.now() - start) / duration) : 1;
      this.applyAlpha();
      if (this.progress < 1) {
        frame = requestAnimationFrame(step);
      } else {
        this.stale = undefined;
        this.cancelTransition = undefined;
      }
    });
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }

  // `stale` stays opaque under `current`: fading both would let the map show through
  // mid-fade (two layers at 0.5 cover only 75%), dimming full-screen rasters.
  private applyAlpha() {
    if (this.current) this.current.alpha = this.targetAlpha * this.progress;
    if (this.stale) this.stale.alpha = this.targetAlpha;
  }

  private cancel() {
    this.cancelTransition?.();
    this.cancelTransition = undefined;
  }
}

function copyParts(parts: ImageryParts) {
  return new ImageryParts({
    imageryProvider: parts.imageryProvider,
    alpha: parts.alpha,
    show: parts.show,
    clippingRectangle: parts.clippingRectangle
  });
}

/** Providers whose picking a transition turned off, so it can turn it back on */
const pickingDisabled = new WeakSet<ImageryProvider>();

/** Only the current layer should return features when the map is clicked */
function disablePickFeatures(provider: ImageryProvider | undefined) {
  if (
    provider &&
    "enablePickFeatures" in provider &&
    provider.enablePickFeatures
  ) {
    provider.enablePickFeatures = false;
    pickingDisabled.add(provider);
  }
}

/** Turn picking back on for a provider that is shown as the current layer again */
function restorePickFeatures(provider: ImageryProvider) {
  if ("enablePickFeatures" in provider && pickingDisabled.delete(provider)) {
    provider.enablePickFeatures = true;
  }
}

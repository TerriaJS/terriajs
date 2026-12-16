import { autorun, computed, observable, runInAction } from "mobx";
import Rectangle from "terriajs-cesium/Source/Core/Rectangle";
import ImageryProvider from "terriajs-cesium/Source/Scene/ImageryProvider";
import {
  tileFinished,
  tileRequested
} from "../../lib/Map/ImageryProvider/ImageryTileActivity";
import { ImageryParts } from "../../lib/ModelMixins/MappableMixin";
import TimeStepTransition, {
  CrossFadeSettings
} from "../../lib/Models/TimeStepTransition";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Long enough for the tiles quiet period (150ms) and a 50ms fade */
const SETTLE_AND_FADE_MS = 400;

describe("TimeStepTransition", function () {
  let current: ReturnType<typeof observable.box<ImageryParts | undefined>>;
  let time: string | undefined;
  let settings: CrossFadeSettings;
  let transition: TimeStepTransition;

  class FakeProvider {
    enablePickFeatures = true;
  }
  const provider = () =>
    new FakeProvider() as unknown as ImageryProvider & FakeProvider;

  /** Change to a new time step */
  const setStep = (stepParts: ImageryParts | undefined, stepTime: string) =>
    runInAction(() => {
      time = stepTime;
      current.set(stepParts);
    });

  const parts = (imageryProvider: ImageryProvider, alpha = 0.8) =>
    new ImageryParts({ imageryProvider, alpha, show: true });

  const loadTiles = (imageryProvider: ImageryProvider) => {
    tileRequested(imageryProvider);
    tileFinished(imageryProvider);
  };

  const shown = () =>
    transition.mapItems().map((p) => ({
      provider: p.imageryProvider,
      alpha: p.alpha
    }));

  beforeEach(function () {
    current = observable.box<ImageryParts | undefined>(undefined, {
      deep: false
    });
    settings = { enabled: true, duration: 50, timeout: 1000 };
    time = "2020";
    transition = new TimeStepTransition({
      current: () => current.get(),
      time: () => time,
      settings: () => settings
    });
  });

  afterEach(function () {
    transition.stop();
  });

  it("returns the current parts unchanged while stopped", function () {
    const a = provider();
    runInAction(() => current.set(parts(a)));
    expect(shown()).toEqual([{ provider: a, alpha: 0.8 }]);
  });

  it("shows the first provider straight away", function () {
    const a = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();
    expect(shown()).toEqual([{ provider: a, alpha: 0.8 }]);
  });

  it("keeps the previous provider until the new one has loaded, then fades", async function () {
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();

    setStep(parts(b), "2021");
    expect(shown()).toEqual([
      { provider: b, alpha: 0 },
      { provider: a, alpha: 0.8 }
    ]);
    expect(a.enablePickFeatures).toBe(false);

    // Not loaded yet - still waiting
    await wait(SETTLE_AND_FADE_MS);
    expect(shown().length).toBe(2);

    loadTiles(b);
    await wait(SETTLE_AND_FADE_MS);
    expect(shown()).toEqual([{ provider: b, alpha: 0.8 }]);
  });

  it("keeps the previous provider opaque while the new one fades in over it", async function () {
    settings = { ...settings, duration: 1000 };
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();

    setStep(parts(b), "2021");
    loadTiles(b);
    await wait(SETTLE_AND_FADE_MS);

    const [incoming, previous] = shown();
    expect(incoming.provider).toBe(b);
    expect(incoming.alpha).toBeGreaterThan(0);
    expect(incoming.alpha).toBeLessThan(0.8);
    expect(previous).toEqual({ provider: a, alpha: 0.8 });
  });

  it("reads computed settings inside an action once the tiles have loaded", async function () {
    // Like the crossFade traits, whose values are computeds
    settings = observable({
      enabled: true,
      timeout: 1000,
      get duration() {
        return 50;
      }
    });
    const warn = spyOn(console, "warn").and.callThrough();
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();

    setStep(parts(b), "2021");
    loadTiles(b);
    await wait(SETTLE_AND_FADE_MS);
    expect(shown()).toEqual([{ provider: b, alpha: 0.8 }]);
    expect(
      warn.calls
        .allArgs()
        .some((args) => String(args[0]).includes("outside a reactive context"))
    ).toBe(false);
  });

  it("fades without recomputing mapItems", async function () {
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();

    let recomputes = 0;
    const mapItems = computed(() => {
      recomputes++;
      return transition.mapItems();
    });
    const dispose = autorun(() => mapItems.get());
    expect(recomputes).toBe(1);

    setStep(parts(b), "2021");
    expect(recomputes).toBe(2);

    loadTiles(b);
    await wait(SETTLE_AND_FADE_MS);
    // Only once more, when the stale provider is dropped - not for every fade step
    expect(recomputes).toBe(3);
    dispose();
  });

  it("updates opacity in place for the same provider", function () {
    const a = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();
    const [shownParts] = transition.mapItems();

    runInAction(() => current.set(parts(a, 0.5)));
    expect(transition.mapItems()[0]).toBe(shownParts);
    expect(shownParts.alpha).toBe(0.5);
  });

  it("swaps straight away when the time step hasn't changed", function () {
    // Eg the provider is recreated after loading, or for a style change
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();

    runInAction(() => current.set(parts(b)));
    expect(shown()).toEqual([{ provider: b, alpha: 0.8 }]);
  });

  it("swaps straight away when disabled", function () {
    settings = { ...settings, enabled: false };
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();

    setStep(parts(b), "2021");
    expect(shown()).toEqual([{ provider: b, alpha: 0.8 }]);
  });

  it("keeps the previous provider while there is no current provider", async function () {
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();

    // Eg a provider that is created asynchronously
    setStep(undefined, "2021");
    expect(shown()).toEqual([{ provider: a, alpha: 0.8 }]);

    setStep(parts(b), "2021");
    expect(shown()).toEqual([
      { provider: b, alpha: 0 },
      { provider: a, alpha: 0.8 }
    ]);
    loadTiles(b);
    await wait(SETTLE_AND_FADE_MS);
    expect(shown()).toEqual([{ provider: b, alpha: 0.8 }]);
  });

  it("drops the previous provider if no current provider arrives in time", async function () {
    settings = { ...settings, timeout: 100 };
    const a = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();

    setStep(undefined, "2021");
    await wait(200);
    expect(shown()).toEqual([]);
  });

  it("keeps the loaded time step when the time changes again during a fade", async function () {
    // Eg playing faster than the fade
    settings = { ...settings, duration: 1000 };
    const a = provider();
    const b = provider();
    const c = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();

    setStep(parts(b), "2021");
    loadTiles(b);
    // Tiles have settled and the fade has started, but isn't halfway
    await wait(300);

    setStep(parts(c), "2022");
    expect(shown().map((p) => p.provider)).toEqual([c, b]);
  });

  it("clips the previous time step too when the clipping changes during a transition", function () {
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();
    setStep(parts(b), "2021");

    const clip = Rectangle.fromDegrees(110, -40, 130, -10);
    runInAction(() =>
      current.set(
        new ImageryParts({
          imageryProvider: b,
          alpha: 0.8,
          show: true,
          clippingRectangle: clip
        })
      )
    );

    expect(
      transition.mapItems().map((p) => ({
        provider: p.imageryProvider,
        clippingRectangle: p.clippingRectangle
      }))
    ).toEqual([
      { provider: b, clippingRectangle: clip },
      { provider: a, clippingRectangle: clip }
    ]);
  });

  it("shows the previous time step straight away when stepping back to it before the new one loads", function () {
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(b)));
    transition.start();

    // Step back to A, then forward to B again before A has loaded. B is still on screen,
    // and its provider is reused (eg kept alive as the pre-rendered next time step).
    setStep(parts(a), "2019");
    expect(b.enablePickFeatures).toBe(false);
    setStep(parts(b), "2020");

    expect(shown()).toEqual([{ provider: b, alpha: 0.8 }]);
    expect(b.enablePickFeatures).toBe(true);
  });

  it("doesn't keep the previous time step past the timeout while the time keeps changing", async function () {
    settings = { ...settings, timeout: 300 };
    const a = provider();
    const b = provider();
    const c = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();

    // Neither time step's tiles load
    setStep(parts(b), "2021");
    await wait(200);
    setStep(parts(c), "2022");
    await wait(250);

    expect(shown()).toEqual([{ provider: c, alpha: 0.8 }]);
  });

  it("doesn't add the next time step if it is the stale one", function () {
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();
    setStep(parts(b), "2021");

    const providers = transition
      .mapItems(parts(a, 0))
      .map((p) => p.imageryProvider);
    expect(providers).toEqual([b, a]);
  });

  it("resets when stopped", function () {
    const a = provider();
    const b = provider();
    runInAction(() => current.set(parts(a)));
    transition.start();
    setStep(parts(b), "2021");
    expect(shown().length).toBe(2);

    transition.stop();
    expect(shown()).toEqual([{ provider: b, alpha: 0.8 }]);

    transition.start();
    expect(shown()).toEqual([{ provider: b, alpha: 0.8 }]);
  });

  it("keeps the pre-rendered next time step in mapItems when it becomes the current one", function () {
    // Like an item's mapItems, with the map's imagery sync (an autorun over them, which a map
    // creates before the transition starts) - a provider missing from any run of the sync
    // would have its layer removed and destroyed
    const next = observable.box<ImageryParts | undefined>(undefined, {
      deep: false
    });
    const item = observable({
      get mapItems() {
        return itemTransition.mapItems(next.get());
      }
    });
    const itemTransition = TimeStepTransition.whileMapItemsObserved(item, {
      current: () => current.get(),
      time: () => time,
      settings: () => settings
    });
    const a = provider();
    const b = provider();
    const c = provider();
    runInAction(() => {
      current.set(parts(a));
      next.set(parts(b));
    });

    const synced: (ImageryProvider | undefined)[][] = [];
    const disposeSync = autorun(() =>
      synced.push(item.mapItems.map((p) => p.imageryProvider))
    );
    synced.length = 0;

    // The next time step becomes the current one, and the one after it is pre-rendered
    runInAction(() => {
      time = "2021";
      current.set(parts(b));
      next.set(parts(c));
    });

    expect(synced.length).toBeGreaterThan(0);
    expect(synced.filter((providers) => !providers.includes(b))).toEqual([]);
    disposeSync();
  });
});

import i18next, { keyFromSelector } from "i18next";
import {
  IReactionDisposer,
  action,
  autorun,
  computed,
  makeObservable,
  observable,
  runInAction,
  toJS,
  when
} from "mobx";
import { createTransformer } from "mobx-utils";
import Clock from "terriajs-cesium/Source/Core/Clock";
import DeveloperError from "terriajs-cesium/Source/Core/DeveloperError";
import CesiumEvent from "terriajs-cesium/Source/Core/Event";
import RequestScheduler from "terriajs-cesium/Source/Core/RequestScheduler";
import RuntimeError from "terriajs-cesium/Source/Core/RuntimeError";
import TerrainProvider from "terriajs-cesium/Source/Core/TerrainProvider";
import createWorldTerrainAsync from "terriajs-cesium/Source/Core/createWorldTerrainAsync";
import Ion from "terriajs-cesium/Source/Core/Ion";
import buildModuleUrl from "terriajs-cesium/Source/Core/buildModuleUrl";
import defined from "terriajs-cesium/Source/Core/defined";
import queryToObject from "terriajs-cesium/Source/Core/queryToObject";
import Entity from "terriajs-cesium/Source/DataSources/Entity";
import SplitDirection from "terriajs-cesium/Source/Scene/SplitDirection";
import URI from "urijs";
import NoopAnalytics from "../Core/Analytics/NoopAnalytics";
import {
  Category,
  DataSourceAction,
  LaunchAction
} from "../Core/Analytics/analyticEvents";
import { Analytics } from "../Core/Analytics/types";
import AsyncLoader from "../Core/AsyncLoader";
import Class from "../Core/Class";
import CorsProxy from "../Core/CorsProxy";
import {
  JsonArray,
  JsonObject,
  isJsonBoolean,
  isJsonNumber,
  isJsonObject,
  isJsonString
} from "../Core/Json";
import { isLatLonHeight } from "../Core/LatLonHeight";
import Result from "../Core/Result";
import ServerConfig, { IServerConfig } from "../Core/ServerConfig";
import TerriaError, {
  TerriaErrorOverrides,
  TerriaErrorSeverity
} from "../Core/TerriaError";
import ensureSuffix from "../Core/ensureSuffix";
import filterOutUndefined from "../Core/filterOutUndefined";
import getDereferencedIfExists from "../Core/getDereferencedIfExists";
import getPath from "../Core/getPath";
import hashEntity from "../Core/hashEntity";
import instanceOf from "../Core/instanceOf";
import isDefined from "../Core/isDefined";
import loadJson from "../Core/loadJson";
import loadJson5 from "../Core/loadJson5";
import { getUriWithoutPath } from "../Core/uriHelpers";
import PickedFeatures, {
  featureBelongsToCatalogItem,
  isProviderCoordsMap
} from "../Map/PickedFeatures/PickedFeatures";
import { getName } from "../ModelMixins/CatalogMemberMixin";
import GroupMixin from "../ModelMixins/GroupMixin";
import MappableMixin, { isDataSource } from "../ModelMixins/MappableMixin";
import ReferenceMixin from "../ModelMixins/ReferenceMixin";
import TimeVarying from "../ModelMixins/TimeVarying";
import NotificationState from "../ReactViewModels/NotificationState";
import { SHARE_VERSION } from "../ReactViews/Map/Panels/SharePanel/BuildShareLink";
import { shareConvertNotification } from "../ReactViews/Notification/shareConvertNotification";
import MappableTraits from "../Traits/TraitsClasses/MappableTraits";
import MapNavigationModel from "../ViewModels/MapNavigation/MapNavigationModel";
import TerriaViewer from "../ViewModels/TerriaViewer";
import { BaseMapsModel } from "./BaseMaps/BaseMapsModel";
import CameraView from "./CameraView";
import Catalog from "./Catalog/Catalog";
import CatalogMemberFactory from "./Catalog/CatalogMemberFactory";
import CatalogProvider from "./Catalog/CatalogProvider";
import SplitItemReference from "./Catalog/CatalogReferences/SplitItemReference";
import {
  ConfigParameters,
  ConfigStrata,
  TerriaConfig,
  createTerriaConfig
} from "./Config/TerriaConfig";
import CommonStrata from "./Definition/CommonStrata";
import { BaseModel } from "./Definition/Model";
import hasTraits from "./Definition/hasTraits";
import updateModelFromJson from "./Definition/updateModelFromJson";
import upsertModelFromJson from "./Definition/upsertModelFromJson";
import { ErrorServiceProvider } from "./ErrorServiceProviders/ErrorService";
import StubErrorServiceProvider from "./ErrorServiceProviders/StubErrorServiceProvider";
import TerriaFeature from "./Feature/Feature";
import GlobeOrMap from "./GlobeOrMap";
import IElementConfig from "./IElementConfig";
import InitSource, {
  InitSourceData,
  InitSourceFromData,
  StartData,
  StoryData,
  isInitFromData,
  isInitFromDataPromise,
  isInitFromOptions,
  isInitFromUrl
} from "./InitSource";
import Internationalization, { I18nStartOptions } from "./Internationalization";
import MapInteractionMode from "./MapInteractionMode";
import NoViewer from "./NoViewer";
import CatalogIndex from "./SearchProviders/CatalogIndex";
import { SearchBarModel } from "./SearchProviders/SearchBarModel";
import { IShareDataService } from "./ShareDataService";
import TimelineStack from "./TimelineStack";
import { isViewerMode, setViewerMode } from "./ViewerMode";
import Workbench from "./Workbench";
import SelectableDimensionWorkflow from "./Workflows/SelectableDimensionWorkflow";
import { defaultLoadConfig } from "./defaultLoadConfig";
import { FeedbackService, IFeedbackService } from "./FeedbackService";
import { LoadConfigResponse } from "./loadConfig";

/** Keep export for experimentation */
export { defaultLoadConfig };
export type { ConfigParameters };

interface StartOptions {
  /**
   * URL of the Terria config to load. Used (via {@link defaultLoadConfig}) when
   * `loadConfig` is not supplied.
   */
  configUrl?: string;
  /** Headers to send when fetching `configUrl`. */
  configUrlHeaders?: {
    [key: string]: string;
  };
  /**
   * Loads the Terria config. Supply this to load config from somewhere other
   * than a URL (e.g. a non-browser/SSR environment). Use the exported
   * {@link defaultLoadConfig} helper for the standard behaviour. When omitted,
   * `configUrl`/`configUrlHeaders` are loaded via {@link defaultLoadConfig}.
   *
   * @experimental - not ready for general consumption!
   */
  loadConfig?: () => Promise<LoadConfigResponse>;
  applicationUrl?: Location | URL;
  shareDataService?: IShareDataService;
  errorService?: ErrorServiceProvider;
  /**
   * i18nOptions is explicitly a separate option from `languageConfiguration`,
   * as `languageConfiguration` can be serialised, but `i18nOptions` may have
   * some functions that are passed in from a TerriaMap
   *  */
  i18nOptions?: I18nStartOptions;

  /**
   * Hook to run before restoring app state from the share URL. This is for
   * example used in terriamap/index.js for loading plugins before restoring
   * app state.
   */
  beforeRestoreAppState?: () => Promise<void> | void;
}

export interface TerriaOptions {
  /**
   * Override detecting base href from document.baseURI.
   * Used in specs to support routes within Browser spec automation framework
   */
  appBaseHref?: string;
  /**
   * Base url where TerriaJS resources can be found.
   * Normally "build/TerriaJS/" in any TerriaMap and "./" in specs
   */
  baseUrl?: string;

  /**
   * Base url where Cesium static resources can be found.
   */
  cesiumBaseUrl?: string;

  analytics?: Analytics;

  corsProxy?: CorsProxy;

  /**
   * Used to enable extending configuration schema definition from external source i.e. TerriaMap.
   * @experimental
   */
  config?: TerriaConfig;
}

interface HomeCameraInit {
  [key: string]: HomeCameraInit[keyof HomeCameraInit];
  north: number;
  east: number;
  south: number;
  west: number;
}

export default class Terria {
  private readonly models = observable.map<string, BaseModel>();

  /** Map from share key -> id */
  readonly shareKeysMap = observable.map<string, string>();
  /** Map from id -> share keys */
  readonly modelIdShareKeysMap = observable.map<string, string[]>();

  /** Base URL for the Terria app. Used for SPA routes */
  readonly appBaseHref: string = ensureSuffix(
    typeof document !== "undefined" ? document.baseURI : "/",
    "/"
  );
  /** Base URL to Terria resources */
  readonly baseUrl: string = "build/TerriaJS/";

  /**
   * Base URL used by Cesium to link to images and other static assets.
   * This can be customized by passing `options.cesiumBaseUrl`
   * Default value is constructed relative to `Terria.baseUrl`.
   */
  readonly cesiumBaseUrl: string;

  readonly tileLoadProgressEvent = new CesiumEvent();
  readonly indeterminateTileLoadProgressEvent = new CesiumEvent();
  readonly workbench = new Workbench();
  readonly overlays = new Workbench();
  readonly baseMapsModel = new BaseMapsModel("basemaps", this);
  readonly searchBarModel = new SearchBarModel(this);
  readonly catalog = new Catalog(this);
  readonly timelineClock = new Clock({ shouldAnimate: false });
  // readonly overrides: any = overrides; // TODO: add options.functionOverrides like in master

  readonly elements = observable.map<string, IElementConfig>();

  @observable
  readonly mainViewer = new TerriaViewer(
    this,
    computed(() =>
      filterOutUndefined(
        this.overlays.items
          .map((item) => (MappableMixin.isMixedInto(item) ? item : undefined))
          .concat(
            this.workbench.items.map((item) =>
              MappableMixin.isMixedInto(item) ? item : undefined
            )
          )
      )
    )
  );
  @computed
  get appName(): string {
    return this.configParameters.appName;
  }
  @computed
  get supportEmail(): string {
    return this.configParameters.supportEmail;
  }

  /**
   * Gets or sets the {@link this.corsProxy} used to determine if a URL needs to be proxied and to proxy it if necessary.
   * @type {CorsProxy}
   */
  corsProxy: CorsProxy;

  /**
   * Gets or sets the instance to which to report Google Analytics-style log
   * events. Default to NoopAnalytics, which does nothing. Can be set to
   * ConsoleAnalytics for development, or GoogleAnalytics to report to Google Analytics.
   */
  readonly analytics: Analytics;

  /**
   * Gets the stack of layers active on the timeline.
   */
  readonly timelineStack = new TimelineStack(this, this.timelineClock);

  @observable
  readonly configParameters: TerriaConfig;

  @observable
  pickedFeatures: PickedFeatures | undefined;

  @observable
  selectedFeature: TerriaFeature | undefined;

  @observable
  allowFeatureInfoRequests: boolean = true;

  /**
   * Gets or sets the stack of map interactions modes.  The mode at the top of the stack
   * (highest index) handles click interactions with the map
   */
  @observable
  mapInteractionModeStack: MapInteractionMode[] = [];

  @observable isWorkflowPanelActive = false;

  /** Gets or sets the active SelectableDimensionWorkflow, if defined, then the workflow will be displayed using `WorkflowPanel` */
  @observable
  selectableDimensionWorkflow?: SelectableDimensionWorkflow;

  /**
   * Flag for zooming to workbench items after all init sources have been loaded.
   *
   * This is automatically enabled when your init file has the following settings:
   * ```
   *    {"initialCamera": {"focusWorkbenchItems": true}}
   * ```
   */
  private focusWorkbenchItemsAfterLoadingInitSources: boolean = false;

  private _loadPersistedSettings: { baseMapPromise?: Promise<void> } = {
    baseMapPromise: undefined
  };

  @computed
  get baseMapContrastColor() {
    return (
      this.baseMapsModel.findBaseMapById(this.mainViewer.baseMap?.uniqueId)
        ?.contrastColor ?? "#ffffff"
    );
  }

  @observable
  readonly userProperties = new Map<string, any>();

  @observable
  readonly initSources: InitSource[] = [];
  private _disposeTranslationDefaults: IReactionDisposer | undefined;

  private _initSourceLoader = new AsyncLoader(
    this.forceLoadInitSources.bind(this)
  );

  @observable serverConfig: IServerConfig | undefined;
  @observable feedbackService: IFeedbackService | undefined;
  @observable shareDataService: IShareDataService | undefined;

  /* Splitter controls */
  @observable showSplitter = false;
  @observable splitPosition = 0.5;
  @observable splitPositionVertical = 0.5;
  @observable terrainSplitDirection: SplitDirection = SplitDirection.NONE;

  @observable depthTestAgainstTerrainEnabled = true;

  /** How see-through the 3D globe is near the camera, from 0 (solid) to 1 (fully transparent). */
  @observable globeTranslucency = 0;

  @observable stories: StoryData[] = [];

  /** `settings.storyAutoStart` from the most recently applied init source (i.e. a share), if it set one. */
  @observable private _storyAutoStartFromInitSource: boolean | undefined;

  /**
   * True to start playing a story as soon as one is loaded, rather than asking the user whether they want to view it.
   *
   * Resolved from the `playStory` hash parameter, then any `settings.storyAutoStart` carried by a share, then the `storyAutoStart` config parameter.
   */
  @computed
  get storyAutoStart(): boolean {
    const playStory = this.userProperties.get("playStory");
    if (isDefined(playStory)) {
      return playStory === "1" || playStory === "true" || playStory === true;
    }
    return (
      this._storyAutoStartFromInitSource ??
      this.configParameters.storyAutoStart ??
      false
    );
  }
  /** True once `start` has restored the app state from the URL. */
  @observable private _appStateRestored = false;

  private _preloadedWorldTerrain: Promise<TerrainProvider> | undefined;

  @observable storyPromptShown: number = 0; // Story Prompt modal will be rendered when this property changes. See StandardUserInterface, section regarding sui.notifications. Ideally move this to ViewState.

  /**
   * Gets or sets the ID of the catalog member that is currently being
   * previewed. This is observed in ViewState. It is used to open "Add data" if a catalog member is open in a share link.
   * This should stay private - use viewState.viewCatalogMember() instead
   */
  @observable private _previewedItemId: string | undefined;
  get previewedItemId() {
    return this._previewedItemId;
  }

  /**
   * Base ratio for maximumScreenSpaceError
   * @type {number}
   */
  @observable baseMaximumScreenSpaceError = 2;

  /**
   * Model to use for map navigation
   */
  @observable mapNavigationModel: MapNavigationModel = new MapNavigationModel(
    this
  );

  /**
   * Gets or sets whether to use the device's native resolution (sets cesium.viewer.resolutionScale to a ratio of devicePixelRatio)
   * @type {boolean}
   */
  @observable useNativeResolution = false;

  /**
   * Whether we think all references in the catalog have been loaded
   * @type {boolean}
   */
  @observable catalogReferencesLoaded: boolean = false;

  augmentedVirtuality?: any;

  readonly notificationState: NotificationState = new NotificationState();

  readonly developmentEnv = process.env.NODE_ENV === "development";

  /**
   * An error service instance. The instance can be provided via the
   * `errorService` startOption. Here we initialize it to stub provider so
   * that the `terria.errorService` always exists.
   */
  errorService: ErrorServiceProvider = new StubErrorServiceProvider();

  /**
   * @experimental
   */
  catalogProvider?: CatalogProvider;

  constructor(options: TerriaOptions = {}) {
    makeObservable(this);
    if (options.appBaseHref) {
      this.appBaseHref = ensureSuffix(
        typeof document !== "undefined"
          ? new URI(options.appBaseHref).absoluteTo(document.baseURI).toString()
          : options.appBaseHref,
        "/"
      );
    }

    if (options.baseUrl) {
      this.baseUrl = ensureSuffix(options.baseUrl, "/");
    }

    // Try to construct an absolute URL to send to Cesium, as otherwise it resolves relative
    // to document.location instead of the correct document.baseURI
    // This URL can still be relative if Terria is running in an environment without `document`
    // (e.g. Node.js) and no absolute URL is passed as an option for `appBaseHref`. In this case,
    // send a relative URL to cesium
    const cesiumBaseUrlRelative =
      options.cesiumBaseUrl ?? `${this.baseUrl}build/Cesium/build/`;
    this.cesiumBaseUrl = ensureSuffix(
      new URI(cesiumBaseUrlRelative).absoluteTo(this.appBaseHref).toString(),
      "/"
    );
    // Casting to `any` as `setBaseUrl` method is not part of the Cesiums' type definitions
    (buildModuleUrl as any).setBaseUrl(this.cesiumBaseUrl);

    this.analytics = options.analytics ?? new NoopAnalytics();

    this.corsProxy = options.corsProxy ?? new CorsProxy();

    this.configParameters = options.config ?? createTerriaConfig();
  }

  /** Raise error to user.
   *
   * This accepts same arguments as `TerriaError.from` - but also has:
   *
   * @param forceRaiseToUser - which can be used to force raise the error
   */
  raiseErrorToUser(
    error: unknown,
    overrides?: TerriaErrorOverrides,
    forceRaiseToUser = false
  ): void {
    const terriaError = TerriaError.from(error, overrides);

    // Set shouldRaiseToUser true if forceRaiseToUser agrument is true
    if (forceRaiseToUser) terriaError.overrideRaiseToUser = true;

    // Log error to error service
    this.errorService.error(
      terriaError,
      this.showsRaisedError(terriaError) ? "modal" : "none"
    );

    // Only show error to user if `ignoreError` flag hasn't been set to "1"
    // Note: this will take precedence over forceRaiseToUser/overrideRaiseToUser
    if (this.userProperties.get("ignoreErrors") !== "1")
      this.notificationState.addNotificationToQueue(
        terriaError.toNotification()
      );

    terriaError.log();
  }

  /** Like `raiseErrorToUser`, but shows the error as a non-blocking toast. */
  raiseErrorToUserAsToast(
    error: unknown,
    overrides?: TerriaErrorOverrides
  ): void {
    const terriaError = TerriaError.from(error, overrides);
    this.errorService.error(
      terriaError,
      this.showsRaisedError(terriaError) ? "toast" : "none"
    );
    if (this.userProperties.get("ignoreErrors") !== "1")
      this.notificationState.addNotificationToQueue(
        terriaError.toToastNotification()
      );
    terriaError.log();
  }

  private showsRaisedError(terriaError: TerriaError): boolean {
    return (
      this.userProperties.get("ignoreErrors") !== "1" &&
      terriaError.shouldRaiseToUser
    );
  }

  @computed
  get currentViewer(): GlobeOrMap {
    return this.mainViewer.currentViewer;
  }

  @computed
  get cesium(): import("./Cesium").default | undefined {
    if (
      isDefined(this.mainViewer) &&
      this.mainViewer.currentViewer.type === "Cesium"
    ) {
      return this.mainViewer.currentViewer as import("./Cesium").default;
    }
  }

  /**
   * @returns The currently active `TerrainProvider` or `undefined`.
   */
  @computed
  get terrainProvider(): TerrainProvider | undefined {
    return this.cesium?.terrainProvider;
  }

  @computed
  get leaflet(): import("./Leaflet").default | undefined {
    if (
      isDefined(this.mainViewer) &&
      this.mainViewer.currentViewer.type === "Leaflet"
    ) {
      return this.mainViewer.currentViewer as import("./Leaflet").default;
    }
  }

  @computed get modelValues() {
    return Array.from<BaseModel>(this.models.values());
  }

  @computed
  get modelIds() {
    return Array.from(this.models.keys());
  }

  getModelById<T extends BaseModel>(type: Class<T>, id: string): T | undefined {
    const model = this.models.get(id);
    if (instanceOf(type, model)) {
      return model;
    }

    // Model does not have the requested type.
    return undefined;
  }

  @action
  addModel(model: BaseModel, shareKeys?: string[]): void {
    if (model.uniqueId === undefined) {
      throw new DeveloperError("A model without a `uniqueId` cannot be added.");
    }

    if (this.models.has(model.uniqueId)) {
      throw new RuntimeError(
        `A model with the specified ID already exists: \`${model.uniqueId}\``
      );
    }

    this.models.set(model.uniqueId, model);
    shareKeys?.forEach((shareKey) =>
      this.addShareKey(model.uniqueId!, shareKey)
    );
  }

  /**
   * Remove references to a model from Terria.
   */
  @action
  removeModelReferences(model: BaseModel): void {
    this.removeSelectedFeaturesForModel(model);
    this.workbench.remove(model);
    if (model.uniqueId) {
      this.models.delete(model.uniqueId);
    }
  }

  /**
   * Free a model's ID without removing it from the workbench.
   */
  @action
  unregisterModel(model: BaseModel): void {
    if (model.uniqueId && this.models.get(model.uniqueId) === model) {
      this.models.delete(model.uniqueId);
    }
  }

  @action
  removeSelectedFeaturesForModel(model: BaseModel): void {
    const pickedFeatures = this.pickedFeatures;
    if (pickedFeatures) {
      // Remove picked features that belong to the catalog item
      pickedFeatures.features.forEach((feature, i) => {
        if (featureBelongsToCatalogItem(feature as TerriaFeature, model)) {
          pickedFeatures?.features.splice(i, 1);
          if (this.selectedFeature === feature)
            this.selectedFeature = undefined;
        }
      });
    }
  }

  getModelIdByShareKey(shareKey: string): string | undefined {
    return this.shareKeysMap.get(shareKey);
  }

  getModelByIdOrShareKey<T extends BaseModel>(
    type: Class<T>,
    id: string
  ): T | undefined {
    const model = this.getModelById(type, id);
    if (model) {
      return model;
    } else {
      const idFromShareKey = this.getModelIdByShareKey(id);
      return idFromShareKey !== undefined
        ? this.getModelById(type, idFromShareKey)
        : undefined;
    }
  }

  async getModelByIdShareKeyOrCatalogIndex(
    id: string
  ): Promise<Result<BaseModel | undefined>> {
    try {
      // See if model exists by ID of sharekey
      const model = this.getModelByIdOrShareKey(BaseModel, id);
      // If no model exists, try to find it through Terria model sharekeys or CatalogIndex sharekeys
      if (model?.uniqueId !== undefined) {
        return new Result(model);
      } else if (this.catalog.index) {
        try {
          await this.catalog.index.load();
        } catch (e) {
          throw TerriaError.from(
            e,
            `Failed to load CatalogIndex while trying to load model \`${id}\``
          );
        }
        const indexModel = this.catalog.index.getModelByIdOrShareKey(id);
        if (indexModel) {
          (await indexModel.loadReference()).throwIfError();
          return new Result(indexModel.target);
        }
      }
    } catch (e) {
      return Result.error(e);
    }
    return new Result(undefined);
  }

  @action
  addShareKey(id: string, shareKey: string): void {
    if (id === shareKey || this.shareKeysMap.has(shareKey)) return;
    this.shareKeysMap.set(shareKey, id);
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.modelIdShareKeysMap.get(id)?.push(shareKey) ??
      this.modelIdShareKeysMap.set(id, [shareKey]);
  }

  setupInitializationUrls(
    baseUri: URI,
    config: LoadConfigResponse["config"]
  ): void {
    const initializationUrls: string[] = config?.initializationUrls || [];
    const initSources: InitSource[] = initializationUrls.map((url) => ({
      name: `Init URL from config ${url}`,
      errorSeverity: TerriaErrorSeverity.Error,
      ...generateInitializationUrl(
        baseUri,
        this.configParameters.initFragmentPaths,
        url
      )
    }));

    // look for v7 catalogs -> push v7-v8 conversion to initSources
    if (Array.isArray(config?.v7initializationUrls)) {
      initSources.push(
        ...(config.v7initializationUrls as JsonArray)
          .filter(isJsonString)
          .map((v7initUrl) => ({
            name: `V7 Init URL from config ${v7initUrl}`,
            errorSeverity: TerriaErrorSeverity.Error,
            data: (async () => {
              try {
                const [{ convertCatalog }, catalog] = await Promise.all([
                  import("catalog-converter"),
                  loadJson5(v7initUrl)
                ]);
                const convert = convertCatalog(catalog, { generateIds: false });
                console.log(
                  `WARNING: ${v7initUrl} is a v7 catalog - it has been upgraded to v8\nMessages:\n`
                );
                convert.messages.forEach((message) =>
                  console.log(`- ${message.path.join(".")}: ${message.message}`)
                );
                return new Result({
                  data: (convert.result as JsonObject | null) || {}
                });
              } catch (error) {
                return Result.error(error, {
                  title: {
                    key: keyFromSelector(
                      ($) => $.models.catalog.convertErrorTitle
                    )
                  },
                  message: {
                    key: keyFromSelector(
                      ($) => $.models.catalog.convertErrorMessage
                    ),
                    parameters: { url: v7initUrl }
                  }
                });
              }
            })()
          }))
      );
    }
    this.initSources.push(...initSources);
  }

  async start(options: StartOptions): Promise<void> {
    // Some hashProperties need to be set before anything else happens
    const hashProperties =
      typeof window !== "undefined"
        ? queryToObject(new URI(window.location).fragment())
        : {};

    if (isDefined(hashProperties["ignoreErrors"])) {
      this.userProperties.set("ignoreErrors", hashProperties["ignoreErrors"]);
    }

    this.shareDataService = options.shareDataService;

    let launchUrlForAnalytics = options.applicationUrl?.href;

    try {
      const loadConfig =
        options.loadConfig ??
        (() =>
          defaultLoadConfig(options.configUrl ?? "", options.configUrlHeaders));
      const { config, baseUri } = await loadConfig();
      launchUrlForAnalytics ||= getUriWithoutPath(baseUri);

      runInAction(() => {
        const updateResult = this.configParameters.update(
          ConfigStrata.definition,
          config.parameters
        );
        if (typeof updateResult === "string") {
          this.raiseErrorToUser(undefined, {
            sender: this,
            title: {
              key: keyFromSelector(($) => $.models.terria.configParseErrorTitle)
            },
            message: `Config validation has failed, map might not function properly.\n<pre>${updateResult}</pre>`,
            severity: TerriaErrorSeverity.Error,
            showDetails: false
          });
        }
        this.setupInitializationUrls(baseUri, config);
      });
    } catch (error) {
      this.raiseErrorToUser(error, {
        sender: this,
        title: {
          key: keyFromSelector(($) => $.models.terria.loadConfigErrorTitle)
        },
        message: `Couldn't load configuration`,
        severity: TerriaErrorSeverity.Error
      });
    }
    this.preloadWorldTerrain();
    this._disposeTranslationDefaults?.();
    this._disposeTranslationDefaults = autorun(() =>
      Internationalization.setDefaultVariables({
        appName: this.appName,
        supportEmail: this.supportEmail
      })
    );
    // Language init and server config don't depend on each other, so with
    // progressive loading they load in parallel rather than back to back.
    const languageInitialized = options.i18nOptions?.skipInit
      ? Promise.resolve()
      : Internationalization.initLanguage(
          this.configParameters.languageConfiguration,
          options.i18nOptions,
          this.baseUrl
        );
    if (!this.progressiveLoading) await languageInitialized;
    setCustomRequestSchedulerDomainLimits(
      this.configParameters.customRequestSchedulerLimits
    );
    if (options.errorService) {
      try {
        this.errorService = options.errorService;
        this.errorService.init(this.configParameters);
      } catch (e) {
        console.error(`Failed to initialize error service`, e);
      }
    }
    this.analytics.start(this.configParameters);
    this.analytics.logEvent(
      Category.launch,
      LaunchAction.url,
      launchUrlForAnalytics
    );
    this.serverConfig = new ServerConfig();
    const [, serverConfig] = await Promise.all([
      languageInitialized,
      this.serverConfig.init(this.configParameters.serverConfigUrl)
    ]);
    this.initCorsProxy({
      proxyAllDomains: serverConfig?.proxyAllDomains,
      allowProxyFor: serverConfig?.allowProxyFor,
      baseProxyUrl: this.configParameters.corsProxyBaseUrl,
      proxyDomains: []
    });
    if (this.shareDataService && serverConfig) {
      this.shareDataService.init({
        sharePrefix: serverConfig.newShareUrlPrefix,
        shareMaxRequestSize: serverConfig.shareMaxRequestSize,
        shareMaxRequestSizeBytes: serverConfig.shareMaxRequestSizeBytes
      });
    }
    if (this.configParameters.feedbackUrl) {
      this.feedbackService = new FeedbackService({
        terria: this,
        feedbackUrl: this.configParameters.feedbackUrl,
        additionalFeedbackParameters: serverConfig?.additionalFeedbackParameters
      });
    }

    // Create catalog index if catalogIndexUrl is set
    // Note: this isn't loaded now, it is loaded in first CatalogSearchProvider.doSearch()
    if (this.configParameters.catalogIndexUrl && !this.catalog.index) {
      this.catalog.index = new CatalogIndex(
        this,
        this.configParameters.catalogIndexUrl
      );
    }

    this.baseMapsModel
      .initializeDefaultBaseMaps()
      .catchError((error) =>
        this.raiseErrorToUser(
          TerriaError.from(error, "Failed to load default basemaps")
        )
      );

    this.searchBarModel
      // TODO: decide how we want to type this properly in the long run
      .initializeSearchProviders(this.configParameters.searchProviders as never)
      .catchError((error) =>
        this.raiseErrorToUser(
          TerriaError.from(error, "Failed to initialize searchProviders")
        )
      );

    if (typeof options.beforeRestoreAppState === "function") {
      try {
        await options.beforeRestoreAppState();
      } catch (error) {
        console.log(error);
      }
    }

    try {
      await this.restoreAppState(options);
    } finally {
      runInAction(() => {
        this._appStateRestored = true;
      });
    }
  }

  /**
   * Starts loading Cesium world terrain as soon as config says it's needed, so
   * the Cesium viewer can start with it rather than swapping it in later.
   * Swapping terrain in discards every globe tile, blanking the globe.
   */
  private preloadWorldTerrain() {
    const config = this.configParameters;
    if (
      typeof window === "undefined" ||
      !this.progressiveLoading ||
      !config.useCesiumIonTerrain ||
      config.cesiumTerrainAssetId !== undefined ||
      config.cesiumTerrainUrl
    ) {
      return;
    }
    if (config.cesiumIonAccessToken !== undefined) {
      Ion.defaultAccessToken = config.cesiumIonAccessToken;
    }
    this._preloadedWorldTerrain = createWorldTerrainAsync({});
    // Failures surface when a viewer takes the promise
    this._preloadedWorldTerrain.catch(() => {});
  }

  /**
   * Whether the progressively loaded UI should show loading states: until
   * `start` has restored app state, and while init sources load after that.
   */
  get isProgressivelyLoading(): boolean {
    return (
      this.progressiveLoading &&
      (!this._appStateRestored || this.isLoadingInitSources)
    );
  }

  /** Whether the `progressiveLoading` experimental feature is on. */
  get progressiveLoading(): boolean {
    return (
      this.configParameters.nextExperimentalFeatures?.progressiveLoading ===
      true
    );
  }

  /** Cesium world terrain requested during `start`, if config asked for it. */
  get preloadedWorldTerrain(): Promise<TerrainProvider> | undefined {
    return this._preloadedWorldTerrain;
  }

  private async restoreAppState(options: StartOptions) {
    if (options.applicationUrl) {
      (await this.updateApplicationUrl(options.applicationUrl.href)).raiseError(
        this
      );
    }

    this.loadPersistedMapSettings();
  }

  /**
   * Zoom to workbench items if `focusWorkbenchItemsAfterLoadingInitSources` is `true`.
   *
   * Note that the current behaviour is to zoom to the first item of the
   * workbench, however in the future we should modify it to zoom to a view
   * which shows all the workbench items.
   *
   * If a Cesium or Leaflet viewer is not available,
   * we wait for it to load before triggering the zoom.
   */
  private async doZoomToWorkbenchItems() {
    if (!this.focusWorkbenchItemsAfterLoadingInitSources) {
      return;
    }

    // TODO: modify this to zoom to a view that shows all workbench items
    // instead of just zooming to the first workbench item!
    const firstMappableItem = this.workbench.items.find((item) =>
      MappableMixin.isMixedInto(item)
    ) as MappableMixin.Instance | undefined;
    if (firstMappableItem) {
      // When the app loads, Cesium/Leaflet viewers are loaded
      // asynchronously. Until they become available, a stub viewer called
      // `NoViewer` is used. `NoViewer` does not implement zooming to mappable
      // items. So here wait for a valid viewer to become available before
      // attempting to zoom to the mappable item.
      const isViewerAvailable = () => this.currentViewer.type !== NoViewer.type;
      // Note: In some situations the following use of when() can result in
      // a hanging promise if a valid viewer never becomes available,
      // for eg: when react is not rendered - `currentViewer` will always be `NoViewer`.
      await when(isViewerAvailable);
      await this.currentViewer.zoomTo(firstMappableItem, 0.0);
    }
  }

  loadPersistedMapSettings(): void {
    const persistViewerMode = this.configParameters.persistViewerMode;
    const hashViewerMode = this.userProperties.get("map");
    if (hashViewerMode && isViewerMode(hashViewerMode)) {
      setViewerMode(hashViewerMode, this.mainViewer);
    } else if (persistViewerMode) {
      const viewerMode = this.getLocalProperty("viewermode") as string;
      if (isDefined(viewerMode) && isViewerMode(viewerMode)) {
        setViewerMode(viewerMode, this.mainViewer);
      }
    }
    const useNativeResolution = this.getLocalProperty("useNativeResolution");
    if (typeof useNativeResolution === "boolean") {
      this.setUseNativeResolution(useNativeResolution);
    }

    const baseMaximumScreenSpaceError = parseFloat(
      this.getLocalProperty("baseMaximumScreenSpaceError")?.toString() || ""
    );
    if (!isNaN(baseMaximumScreenSpaceError)) {
      this.setBaseMaximumScreenSpaceError(baseMaximumScreenSpaceError);
    }
  }

  @action
  setUseNativeResolution(useNativeResolution: boolean): void {
    this.useNativeResolution = useNativeResolution;
  }

  @action
  setBaseMaximumScreenSpaceError(baseMaximumScreenSpaceError: number): void {
    this.baseMaximumScreenSpaceError = baseMaximumScreenSpaceError;
  }

  async loadPersistedOrInitBaseMap(): Promise<void> {
    const baseMapItems = this.baseMapsModel.baseMapItems;
    // Set baseMap fallback to first option
    let baseMap = baseMapItems.at(0);
    const persistedBaseMapId = this.getLocalProperty("basemap") as string;
    const persistedBaseMap =
      this.baseMapsModel.findBaseMapById(persistedBaseMapId);
    if (
      persistedBaseMap?.item &&
      MappableMixin.isMixedInto(persistedBaseMap.item)
    ) {
      baseMap = persistedBaseMap;
    } else {
      // Try to find basemap using defaultBaseMapId and defaultBaseMapName
      const defaultBaseMap =
        this.baseMapsModel.findBaseMapById(
          this.baseMapsModel.defaultBaseMapId
        ) ??
        this.baseMapsModel.findBaseMapByName(
          this.baseMapsModel.defaultBaseMapName
        );

      if (
        defaultBaseMap?.item &&
        MappableMixin.isMixedInto(defaultBaseMap.item)
      ) {
        baseMap = defaultBaseMap;
      }
    }
    if (baseMap?.item)
      await this.mainViewer.setBaseMap(baseMap.item as MappableMixin.Instance);
  }

  get isLoadingInitSources(): boolean {
    return this._initSourceLoader.isLoading;
  }

  /**
   * Asynchronously loads init sources
   */
  loadInitSources(): Promise<Result<void>> {
    return this._initSourceLoader.load();
  }

  dispose(): void {
    this._initSourceLoader.dispose();
    this._disposeTranslationDefaults?.();
  }

  async updateFromStartData(
    startData: unknown,
    /** Name for startData initSources - this is only used for debugging purposes */
    name: string = "Application start data",
    /** Error severity to use for loading startData init sources - default will be `TerriaErrorSeverity.Error` */
    errorSeverity?: TerriaErrorSeverity
  ): Promise<Result<void>> {
    try {
      await interpretStartData(this, startData, name, errorSeverity);
    } catch (e) {
      return Result.error(e);
    }

    return await this.loadInitSources();
  }

  async updateApplicationUrl(newUrl: string): Promise<Result<void>> {
    const uri = new URI(newUrl);
    const hash = uri.fragment();
    const hashProperties = queryToObject(hash);

    function checkSegments(urlSegments: string[], customRoute: string) {
      // Accept /${customRoute}/:some-id/ or /${customRoute}/:some-id
      return (
        ((urlSegments.length === 3 && urlSegments[2] === "") ||
          urlSegments.length === 2) &&
        urlSegments[0] === customRoute &&
        urlSegments[1].length > 0
      );
    }

    try {
      await interpretHash(
        this,
        hashProperties,
        this.userProperties,
        new URI(newUrl).filename("").query("").hash("")
      );

      // /catalog/ and /story/ routes
      if (newUrl.startsWith(this.appBaseHref)) {
        const pageUrl = new URL(newUrl);
        // Find relative path from baseURI to documentURI excluding query and hash
        // then split into url segments
        // e.g. "http://ci.terria.io/main/story/1#map=2d" -> ["story", "1"]
        const segments = (pageUrl.origin + pageUrl.pathname)
          .slice(this.appBaseHref.length)
          .split("/");
        if (checkSegments(segments, "catalog")) {
          this.initSources.push({
            name: `Go to ${pageUrl.pathname}`,
            errorSeverity: TerriaErrorSeverity.Error,
            data: {
              previewedItemId: decodeURIComponent(segments[1])
            }
          });
          const replaceUrl = new URL(newUrl);
          replaceUrl.pathname = new URL(this.appBaseHref).pathname;
          history.replaceState({}, "", replaceUrl.href);
        } else if (
          checkSegments(segments, "story") &&
          isDefined(this.configParameters.storyRouteUrlPrefix)
        ) {
          let storyJson;
          try {
            storyJson = await loadJson(
              `${this.configParameters.storyRouteUrlPrefix}${segments[1]}`
            );
          } catch (e) {
            throw TerriaError.from(e, {
              message: `Failed to fetch story \`"${this.appName}/${segments[1]}"\``
            });
          }
          await interpretStartData(
            this,
            storyJson,
            `Start data from story \`"${this.appName}/${segments[1]}"\``
          );
          runInAction(() => this.userProperties.set("playStory", "1"));
        }
      }
    } catch (e) {
      this.raiseErrorToUser(e);
    }

    return await this.loadInitSources();
  }

  protected async forceLoadInitSources(): Promise<void> {
    const loadInitSource = createTransformer(
      async (initSource: InitSource): Promise<InitSourceData | undefined> => {
        let initSourceData: InitSourceData | undefined;
        if (isInitFromUrl(initSource)) {
          try {
            const json = await loadJson5(initSource.initUrl);
            if (isJsonObject(json, false)) {
              initSourceData = json;
            }
          } catch (e) {
            throw TerriaError.from(e, {
              message: {
                key: keyFromSelector(
                  ($) => $.models.terria.loadingInitJsonMessage
                ),
                parameters: { url: initSource.initUrl }
              }
            });
          }
        } else if (isInitFromOptions(initSource)) {
          let error: unknown;
          for (const option of initSource.options) {
            try {
              initSourceData = await loadInitSource(option);
              if (initSourceData !== undefined) break;
            } catch (err) {
              error = err;
            }
          }
          if (initSourceData === undefined && error !== undefined) throw error;
        } else if (isInitFromData(initSource)) {
          initSourceData = initSource.data;
        } else if (isInitFromDataPromise(initSource)) {
          initSourceData = (await initSource.data).throwIfError()?.data;
        }

        return initSourceData;
      }
    );

    const errors: TerriaError[] = [];

    // Load all init sources
    // Converts them to InitSourceFromData
    const loadedInitSources = await Promise.all(
      this.initSources.map(async (initSource) => {
        try {
          return {
            name: initSource.name,
            errorSeverity: initSource.errorSeverity,
            data: await loadInitSource(initSource)
          } as InitSourceFromData;
        } catch (e) {
          errors.push(
            TerriaError.from(e, {
              severity: initSource.errorSeverity,
              message: {
                key: keyFromSelector(
                  ($) => $.models.terria.loadingInitSourceError2Message
                ),
                parameters: { loadSource: initSource.name ?? "Unknown source" }
              }
            })
          );
        }
      })
    );

    const initSourcesToApply = withoutSupersededState(loadedInitSources);

    let baseMapPromise: Promise<void> | undefined;
    // Sequentially apply all InitSources
    for (let i = 0; i < initSourcesToApply.length; i++) {
      const initSource = initSourcesToApply[i];
      if (!isDefined(initSource?.data)) continue;
      try {
        const result = await this._applyInitData({
          initData: initSource!.data
        });
        // Capture the base map promise before handling any error, otherwise it
        // is dropped and races `loadPersistedOrInitBaseMap()` below.
        if (result.baseMapPromise) {
          baseMapPromise = result.baseMapPromise;
        }
        if (result.error) throw result.error;
      } catch (e) {
        errors.push(
          TerriaError.from(e, {
            severity: initSource?.errorSeverity,
            message: {
              key: keyFromSelector(
                ($) => $.models.terria.loadingInitSourceError2Message
              ),
              parameters: {
                loadSource: initSource!.name ?? "Unknown source"
              }
            }
          })
        );
      }
    }

    // Wait for any basemap loaded from applyInitData to finish
    // loading before we restore from user preference.
    Promise.resolve(baseMapPromise).finally(() => {
      runInAction(() => {
        if (!this.mainViewer.baseMap) {
          // Note: there is no "await" here - as basemaps can take a while
          // to load and there is no need to wait for them to load before
          // rendering Terria
          this.loadPersistedOrInitBaseMap();
        }
      });
    });

    // Zoom to workbench items if any of the init sources specifically requested it
    if (this.focusWorkbenchItemsAfterLoadingInitSources) {
      this.doZoomToWorkbenchItems();
    }

    if (errors.length > 0) {
      // Note - this will get wrapped up in a Result object because it is called in AsyncLoader
      throw TerriaError.combine(errors, {
        title: {
          key: keyFromSelector(
            ($) => $.models.terria.loadingInitSourcesErrorTitle
          )
        },
        message: {
          key: keyFromSelector(
            ($) => $.models.terria.loadingInitSourcesErrorMessage
          ),
          parameters: { email: this.supportEmail }
        }
      });
    }
  }

  private async loadModelStratum(
    modelId: string,
    stratumId: string,
    allModelStratumData: JsonObject,
    replaceStratum: boolean
  ): Promise<Result<BaseModel | undefined>> {
    const thisModelStratumData = allModelStratumData[modelId] || {};
    if (!isJsonObject(thisModelStratumData)) {
      return Result.error(
        new TerriaError({
          sender: this,
          title: "Invalid model traits",
          message: `The traits of model \`${modelId}\` must be a JSON object.`
        })
      );
    }

    const cleanStratumData = { ...thisModelStratumData };
    delete cleanStratumData.dereferenced;
    delete cleanStratumData.knownContainerUniqueIds;

    const errors: TerriaError[] = [];

    const containerIds = thisModelStratumData.knownContainerUniqueIds;
    if (Array.isArray(containerIds)) {
      // Groups that contain this item must be loaded before this item.
      await Promise.all(
        containerIds.map(async (containerId) => {
          if (typeof containerId !== "string") {
            return;
          }
          // Skip containers that weren't saved and can't be found, e.g. transient search groups
          if (
            allModelStratumData[containerId] === undefined &&
            (
              await this.getModelByIdShareKeyOrCatalogIndex(containerId)
            ).ignoreError() === undefined
          ) {
            return;
          }
          try {
            const container = (
              await this.loadModelStratum(
                containerId,
                stratumId,
                allModelStratumData,
                replaceStratum
              )
            ).pushErrorTo(errors, `Failed to load container ${containerId}`);

            if (container) {
              const dereferenced = ReferenceMixin.isMixedInto(container)
                ? container.target
                : container;
              if (GroupMixin.isMixedInto(dereferenced)) {
                (await dereferenced.loadMembers()).pushErrorTo(
                  errors,
                  `Failed to load group ${dereferenced.uniqueId}`
                );
              }
            }
          } catch (e) {
            errors.push(
              TerriaError.from(e, `Failed to load container ${containerId}`)
            );
          }
        })
      );
    }

    const model = (
      await this.getModelByIdShareKeyOrCatalogIndex(modelId)
    ).pushErrorTo(errors);
    if (model?.uniqueId !== undefined) {
      // Update modelId from model sharekeys or CatalogIndex sharekeys
      modelId = model.uniqueId;
    }

    // If this model is a `SplitItemReference` we must load the source item first
    const splitSourceId = cleanStratumData.splitSourceItemId;
    if (
      cleanStratumData.type === SplitItemReference.type &&
      typeof splitSourceId === "string"
    ) {
      (
        await this.loadModelStratum(
          splitSourceId,
          stratumId,
          allModelStratumData,
          replaceStratum
        )
      ).pushErrorTo(
        errors,
        `Failed to load SplitItemReference ${splitSourceId}`
      );
    }

    const loadedModel = upsertModelFromJson(
      CatalogMemberFactory,
      this,
      "/",
      stratumId,
      {
        ...cleanStratumData,
        id: modelId
      },
      {
        replaceStratum
      }
    ).pushErrorTo(errors);

    if (loadedModel && Array.isArray(containerIds)) {
      containerIds.forEach((containerId) => {
        if (
          typeof containerId === "string" &&
          loadedModel.knownContainerUniqueIds.indexOf(containerId) < 0
        ) {
          loadedModel.knownContainerUniqueIds.push(containerId);
        }
      });
    }
    // If we're replacing the stratum and the existing model is already
    // dereferenced, we need to replace the dereferenced stratum, too,
    // even if there's no trace of it in the load data.
    let dereferenced: JsonObject | undefined = isJsonObject(
      thisModelStratumData.dereferenced
    )
      ? thisModelStratumData.dereferenced
      : undefined;
    if (
      loadedModel &&
      replaceStratum &&
      dereferenced === undefined &&
      ReferenceMixin.isMixedInto(loadedModel) &&
      loadedModel.target !== undefined
    ) {
      dereferenced = {};
    }
    if (loadedModel && ReferenceMixin.isMixedInto(loadedModel)) {
      (await loadedModel.loadReference()).pushErrorTo(
        errors,
        `Failed to load reference ${loadedModel.uniqueId}`
      );

      if (isDefined(loadedModel.target)) {
        updateModelFromJson(
          loadedModel.target,
          stratumId,
          dereferenced || {},
          replaceStratum
        ).pushErrorTo(
          errors,
          `Failed to update model from JSON: ${loadedModel.target!.uniqueId}`
        );
      }
    } else if (dereferenced) {
      errors.push(
        new TerriaError({
          sender: this,
          title: "Model cannot be dereferenced",
          message: `Model ${getName(
            loadedModel
          )} has a \`dereferenced\` property, but the model cannot be dereferenced.`
        })
      );
    }

    if (loadedModel) {
      const dereferencedGroup = getDereferencedIfExists(loadedModel);
      if (GroupMixin.isMixedInto(dereferencedGroup)) {
        if (dereferencedGroup.isOpen) {
          (await dereferencedGroup.loadMembers()).pushErrorTo(
            errors,
            `Failed to open group ${dereferencedGroup.uniqueId}`
          );
        }
      }
    }

    return new Result(
      loadedModel,
      TerriaError.combine(errors, {
        // This will set TerriaErrorSeverity to Error if the model which FAILED to load is in the workbench.
        severity: () =>
          this.workbench.items.find(
            (workbenchItem) => workbenchItem.uniqueId === modelId
          )
            ? TerriaErrorSeverity.Error
            : TerriaErrorSeverity.Warning,
        message: {
          key: keyFromSelector(($) => $.models.terria.loadModelErrorMessage),
          parameters: { model: modelId }
        }
      })
    );
  }

  /**
   * Adds `model` (or what it dereferences to) to `newItems` and loads its map
   * items. Errors for a model that is added to the workbench are collected in
   * `itemErrors`, other errors are pushed to `errors`.
   */
  private async pushAndLoadMapItems(
    model: BaseModel,
    context: {
      newItems: BaseModel[];
      itemErrors: Map<BaseModel, TerriaError[]>;
      modelErrors: Map<BaseModel, TerriaError[]>;
      errors: TerriaError[];
    },
    inheritedErrors: TerriaError[] = []
  ) {
    const { newItems, itemErrors, modelErrors, errors } = context;
    const modelErrorList = [
      ...inheritedErrors,
      ...(modelErrors.get(model) ?? [])
    ];
    modelErrors.delete(model);

    const addItem = (item: BaseModel, itemErrorList: TerriaError[]) => {
      newItems.push(item);
      itemErrors.set(item, itemErrorList);
    };

    if (ReferenceMixin.isMixedInto(model)) {
      (await model.loadReference()).pushErrorTo(modelErrorList);

      if (model.target !== undefined) {
        await this.pushAndLoadMapItems(model.target, context, modelErrorList);
      } else {
        addItem(model, [
          ...modelErrorList,
          TerriaError.from(
            "Reference model has no target. Model Id: " + model.uniqueId
          )
        ]);
      }
    } else if (GroupMixin.isMixedInto(model)) {
      errors.push(...modelErrorList);
      (await model.loadMembers()).pushErrorTo(errors);

      const memberModels = model.memberModels;
      // preserve order
      const memberBuckets: BaseModel[][] = memberModels.map(() => []);
      await Promise.all(
        memberModels.map((m, i) =>
          this.pushAndLoadMapItems(m, {
            ...context,
            newItems: memberBuckets[i]
          })
        )
      );
      newItems.push(...memberBuckets.flat());
    } else if (MappableMixin.isMixedInto(model)) {
      addItem(model, modelErrorList);
      (await model.loadMapItems()).pushErrorTo(modelErrorList);
    } else {
      addItem(model, [
        ...modelErrorList,
        TerriaError.from(
          "Can not load an un-mappable item to the map. Item Id: " +
            model.uniqueId
        )
      ]);
    }
  }

  async applyInitData(params: {
    initData: InitSourceData;
    replaceStratum?: boolean;
    // When feature picking state is missing from the initData, unset the state only if this flag is true
    // This is for eg, set to true when switching through story slides.
    canUnsetFeaturePickingState?: boolean;
  }): Promise<void> {
    const { error } = await this._applyInitData(params);
    if (error) throw error;
  }

  /**
   * @private
   */
  @action
  async _applyInitData({
    initData,
    replaceStratum = false,
    canUnsetFeaturePickingState = false
  }: {
    initData: InitSourceData;
    replaceStratum?: boolean;
    canUnsetFeaturePickingState?: boolean;
  }): Promise<{
    baseMapPromise: Promise<void> | undefined;
    error: TerriaError | undefined;
  }> {
    const errors: TerriaError[] = [];

    initData = toJS(initData);

    let baseMapPromise: Promise<void> | undefined;

    /**
     * Applies one part of the init data, collecting any error instead of
     * throwing it.
     *
     * Returns whatever `apply` returned, or `undefined` if it threw.
     */
    const applyPart = <T>(name: string, apply: () => T): T | undefined => {
      try {
        return apply();
      } catch (e) {
        errors.push(
          TerriaError.from(e, `Failed to apply \`${name}\` from init data`)
        );
        return undefined;
      }
    };

    const applyPartAsync = async <T>(
      name: string,
      apply: () => Promise<T>
    ): Promise<T | undefined> => {
      try {
        return await apply();
      } catch (e) {
        errors.push(
          TerriaError.from(e, `Failed to apply \`${name}\` from init data`)
        );
        return undefined;
      }
    };

    const stratumId =
      typeof initData.stratum === "string"
        ? initData.stratum
        : CommonStrata.definition;

    // Extract the list of CORS-ready domains.
    applyPart("corsDomains", () => {
      if (Array.isArray(initData.corsDomains)) {
        this.corsProxy.corsDomains.push(...(initData.corsDomains as string[]));
      }
    });

    // Add catalog members
    applyPart("catalog", () => {
      if (initData.catalog !== undefined) {
        this.catalog.group
          .addMembersFromJson(stratumId, initData.catalog)
          .pushErrorTo(errors);
      }
    });

    // Show/hide elements in mapNavigationModel
    applyPart("elements", () => {
      if (isJsonObject(initData.elements)) {
        this.elements.merge(initData.elements);
        // we don't want to go through all elements unless they are added.
        if (this.mapNavigationModel.items.length > 0) {
          this.elements.forEach((element, key) => {
            if (isDefined(element.visible)) {
              if (element.visible) {
                this.mapNavigationModel.show(key);
              } else {
                this.mapNavigationModel.hide(key);
              }
            }
          });
        }
      }
    });

    // Add stories
    applyPart("stories", () => {
      if (Array.isArray(initData.stories)) {
        this.stories = initData.stories;
        this.storyPromptShown++;
      }
    });

    // Add map settings
    applyPart("viewerMode", () => {
      if (isJsonString(initData.viewerMode)) {
        const viewerMode = initData.viewerMode.toLowerCase();
        if (isViewerMode(viewerMode)) {
          setViewerMode(viewerMode, this.mainViewer);
        }
      }
    });

    applyPart("baseMaps", () => {
      if (isJsonObject(initData.baseMaps)) {
        this.baseMapsModel
          .loadFromJson(CommonStrata.definition, initData.baseMaps)
          .pushErrorTo(errors, "Failed to load basemaps");
      }
    });

    applyPart("homeCamera", () => {
      if (isJsonObject(initData.homeCamera)) {
        this.loadHomeCamera(initData.homeCamera);
      }
    });

    applyPart("initialCamera", () => {
      if (isJsonObject(initData.initialCamera)) {
        // When initialCamera is set:
        // - try to construct a CameraView and zoom to it
        // - otherwise, if `initialCamera.focusWorkbenchItems` is `true` flag it
        //   so that we can zoom after the workbench items are loaded.
        // - If there are multiple initSources, the setting from the last source takes effect
        try {
          const initialCamera = CameraView.fromJson(initData.initialCamera);
          // Jump straight to the camera while restoring at start up: an
          // application may already be showing the map, and a flight from the
          // home view would be cut short (and reject) when a story starts.
          this.currentViewer.zoomTo(
            initialCamera,
            this.progressiveLoading && !this._appStateRestored ? 0.0 : 2.0
          );
          // reset in case this was enabled by a previous initSource
          this.focusWorkbenchItemsAfterLoadingInitSources = false;
        } catch (error) {
          // Not a CameraView but does it specify focusWorkbenchItems?
          if (typeof initData.initialCamera.focusWorkbenchItems === "boolean") {
            this.focusWorkbenchItemsAfterLoadingInitSources =
              initData.initialCamera.focusWorkbenchItems;
          } else {
            throw error;
          }
        }
      }
    });

    applyPart("showSplitter", () => {
      if (isJsonBoolean(initData.showSplitter)) {
        this.showSplitter = initData.showSplitter;
      }
    });

    applyPart("splitPosition", () => {
      if (isJsonNumber(initData.splitPosition)) {
        this.splitPosition = initData.splitPosition;
      }
    });

    applyPart("settings", () => {
      if (isJsonObject(initData.settings)) {
        if (isJsonNumber(initData.settings.baseMaximumScreenSpaceError)) {
          this.setBaseMaximumScreenSpaceError(
            initData.settings.baseMaximumScreenSpaceError
          );
        }
        if (isJsonBoolean(initData.settings.useNativeResolution)) {
          this.setUseNativeResolution(initData.settings.useNativeResolution);
        }
        if (isJsonBoolean(initData.settings.alwaysShowTimeline)) {
          this.timelineStack.setAlwaysShowTimeline(
            initData.settings.alwaysShowTimeline
          );
        }
        if (isJsonString(initData.settings.baseMapId)) {
          baseMapPromise = this.mainViewer.setBaseMap(
            this.baseMapsModel.findBaseMapById(initData.settings.baseMapId)
              ?.item
          );
        }
        if (isJsonNumber(initData.settings.terrainSplitDirection)) {
          this.terrainSplitDirection = initData.settings.terrainSplitDirection;
        }
        if (isJsonBoolean(initData.settings.depthTestAgainstTerrainEnabled)) {
          this.depthTestAgainstTerrainEnabled =
            initData.settings.depthTestAgainstTerrainEnabled;
        }
        if (isJsonNumber(initData.settings.globeTranslucency)) {
          this.globeTranslucency = initData.settings.globeTranslucency;
        }
        if (isJsonBoolean(initData.settings.storyAutoStart)) {
          this._storyAutoStartFromInitSource = initData.settings.storyAutoStart;
        }
      }
    });

    // Copy but don't yet load the workbench.
    const workbench = Array.isArray(initData.workbench)
      ? initData.workbench.slice()
      : [];

    const timeline = Array.isArray(initData.timeline)
      ? initData.timeline.slice()
      : [];

    // NOTE: after this Promise, this function is no longer an `@action`
    const models = initData.models;
    // Errors for models that end up in the workbench are shown on the
    // workbench item instead of being raised to the user.
    const modelErrors = new Map<BaseModel, TerriaError[]>();
    if (isJsonObject(models, false)) {
      await Promise.all(
        Object.keys(models).map((modelId) =>
          applyPartAsync(`model ${modelId}`, async () => {
            const { error } = await this.loadModelStratum(
              modelId,
              stratumId,
              models,
              replaceStratum
            );
            if (!error) return;
            const model = this.getModelByIdOrShareKey(BaseModel, modelId);
            if (model) {
              modelErrors.set(model, [error]);
            } else {
              errors.push(error);
            }
          })
        )
      );
    }

    applyPart("previewedItemId", () => {
      runInAction(() => {
        if (isJsonString(initData.previewedItemId)) {
          this._previewedItemId = initData.previewedItemId;
        }
      });
    });

    // Set the new contents of the workbench.
    // Note `newItems` is collected outside of `applyPartAsync` so that items
    // which loaded successfully are added to the workbench even if others fail.
    const newItems: BaseModel[] = [];
    const itemErrors = new Map<BaseModel, TerriaError[]>();

    await applyPartAsync("workbench", async () => {
      const workbenchModels = filterOutUndefined(
        workbench.map((modelId) => {
          if (typeof modelId !== "string") {
            errors.push(
              new TerriaError({
                sender: this,
                title: "Invalid model ID in workbench",
                message: "A model ID in the workbench list is not a string."
              })
            );
            return undefined;
          }
          return applyPart(`workbench item \`${modelId}\``, () =>
            this.getModelByIdOrShareKey(BaseModel, modelId)
          );
        })
      );
      const newItemsRaw = Array.from(new Set(workbenchModels));

      // Load every workbench item concurrently preserving order
      const newItemBuckets: BaseModel[][] = newItemsRaw.map(() => []);
      await Promise.all(
        newItemsRaw.map((model, i) =>
          applyPartAsync(`workbench item \`${model.uniqueId}\``, () =>
            this.pushAndLoadMapItems(model, {
              newItems: newItemBuckets[i],
              itemErrors,
              modelErrors,
              errors
            })
          )
        )
      );
      newItems.push(...newItemBuckets.flat());

      newItems.forEach((item) => {
        applyPart(`workbench analytics for \`${item.uniqueId}\``, () => {
          // fire the google analytics event
          this.analytics.logEvent(
            Category.dataSource,
            DataSourceAction.addFromShareOrInit,
            getPath(item)
          );
        });
      });
    });

    runInAction(() => {
      this.workbench.items = newItems;
      newItems.forEach((item) =>
        this.workbench.setItemErrors(item, itemErrors.get(item) ?? [])
      );
    });
    itemErrors.forEach((itemErrorList) =>
      itemErrorList.forEach((error) => {
        this.errorService.error(error, "workbench");
        error.log();
      })
    );
    modelErrors.forEach((modelErrorList) => errors.push(...modelErrorList));

    // For ids that don't correspond to models resolve an id by share keys
    applyPart("timeline", () => {
      const timelineWithShareKeysResolved = new Set(
        filterOutUndefined(
          timeline.map((modelId) => {
            if (typeof modelId !== "string") {
              errors.push(
                new TerriaError({
                  sender: this,
                  title: "Invalid model ID in timeline",
                  message: "A model ID in the timneline list is not a string."
                })
              );
            } else {
              if (this.getModelById(BaseModel, modelId) !== undefined) {
                return modelId;
              } else {
                return this.getModelIdByShareKey(modelId);
              }
            }
          })
        )
      );

      // TODO: the timelineStack should be populated from the `timeline` property,
      // not from the workbench.
      runInAction(
        () =>
          (this.timelineStack.items = this.workbench.items
            .filter((item) => {
              return (
                item.uniqueId &&
                timelineWithShareKeysResolved.has(item.uniqueId)
              );
              // && TODO: what is a good way to test if an item is of type TimeVarying.
            })
            .map((item) => item as TimeVarying))
      );
    });

    applyPart("pickedFeatures", () => {
      if (isJsonObject(initData.pickedFeatures)) {
        when(() => !(this.currentViewer instanceof NoViewer)).then(() => {
          if (isJsonObject(initData.pickedFeatures)) {
            this.loadPickedFeatures(initData.pickedFeatures).catch((e) => {
              // Note: not raised to the user - `pickedFeatures.error` is
              // already surfaced in the feature info panel, and Leaflet
              // rejects `allFeaturesAvailablePromise` by design.
              const error = TerriaError.from(
                e,
                "Failed to load picked features"
              );
              this.errorService.error(error, "none");
              error.log();
            });
          }
        });
      } else if (canUnsetFeaturePickingState) {
        runInAction(() => {
          this.pickedFeatures = undefined;
          this.selectedFeature = undefined;
        });
      }
    });

    applyPart("shortenShareUrls", () => {
      if (initData.settings?.shortenShareUrls !== undefined) {
        this.setLocalProperty(
          "shortenShareUrls",
          initData.settings.shortenShareUrls
        );
      }
    });

    // Note the error is returned rather than thrown so that callers can still
    // await `baseMapPromise` - dropping it races the base map loaded here
    // against the persisted base map fallback.
    const error =
      errors.length > 0
        ? TerriaError.combine(errors, {
            message: {
              key: keyFromSelector(
                ($) => $.models.terria.loadingInitSourceErrorTitle
              )
            }
          })
        : undefined;

    return { baseMapPromise, error };
  }

  @action
  loadHomeCamera(homeCameraInit: JsonObject | HomeCameraInit): void {
    this.mainViewer.homeCamera = CameraView.fromJson(homeCameraInit);
  }

  @action
  async loadPickedFeatures(pickedFeatures: JsonObject): Promise<void> {
    let vectorFeatures: TerriaFeature[] = [];
    const featureIndex: Record<number, TerriaFeature[] | undefined> = {};

    if (Array.isArray(pickedFeatures.entities)) {
      // Build index of terria features by a hash of their properties.
      const relevantItems = this.workbench.items.filter(
        (item) =>
          hasTraits(item, MappableTraits, "show") &&
          item.show &&
          MappableMixin.isMixedInto(item)
      ) as MappableMixin.Instance[];

      relevantItems.forEach((item) => {
        const entities: Entity[] = item.mapItems
          .filter(isDataSource)
          .reduce((arr: Entity[], ds) => arr.concat(ds.entities.values), []);

        entities.forEach((entity) => {
          const feature = TerriaFeature.fromEntityCollectionOrEntity(entity);
          const hash = hashEntity(feature, this);

          featureIndex[hash] = (featureIndex[hash] || []).concat([feature]);
        });
      });

      // Go through the features we've got from terria match them up to the id/name info we got from the
      // share link, filtering out any without a match.
      vectorFeatures = filterOutUndefined(
        pickedFeatures.entities.map((e) => {
          if (isJsonObject(e) && typeof e.hash === "number") {
            const features = featureIndex[e.hash] || [];
            const match = features.find((f) => f.name === e.name);
            return match;
          }
        })
      );
    }

    // Set the current pick location, if we have a valid coord
    const maybeCoords: any = pickedFeatures.pickCoords;
    const pickCoords = {
      latitude: maybeCoords?.lat,
      longitude: maybeCoords?.lng,
      height: maybeCoords?.height
    };
    if (
      isLatLonHeight(pickCoords) &&
      isProviderCoordsMap(pickedFeatures.providerCoords)
    ) {
      this.currentViewer.pickFromLocation(
        pickCoords,
        pickedFeatures.providerCoords,
        vectorFeatures
      );
    }

    if (this.pickedFeatures?.allFeaturesAvailablePromise) {
      // When feature picking is done, set the selected feature
      await this.pickedFeatures?.allFeaturesAvailablePromise;
    }

    runInAction(() => {
      this.pickedFeatures?.features.forEach((feature) => {
        const hash = hashEntity(feature, this);
        featureIndex[hash] = (featureIndex[hash] || []).concat([feature]);
      });

      // Find picked feature by matching feature hash
      // Also try to match name if defined
      const current = pickedFeatures.current;
      if (isJsonObject(current) && typeof current.hash === "number") {
        const selectedFeature =
          (featureIndex[current.hash] || []).find(
            (feature) => feature.name === current.name
          ) ?? featureIndex[current.hash]?.[0];
        if (selectedFeature) {
          this.selectedFeature = selectedFeature;
        }
      }
    });
  }

  initCorsProxy({
    proxyAllDomains,
    allowProxyFor,
    baseProxyUrl = CorsProxy.DEFAULT_BASE_PROXY_PATH,
    proxyDomains = []
  }: {
    proxyAllDomains?: boolean;
    allowProxyFor?: string[];
    baseProxyUrl?: string;
    proxyDomains?: string[];
  }): void {
    if (this.configParameters.proxyableDomainsUrl) {
      console.warn(
        i18next.t(($) => $.models.terria.proxyableDomainsDeprecation)
      );
    }
    this.corsProxy.init(
      proxyAllDomains,
      allowProxyFor,
      baseProxyUrl,
      proxyDomains
    );
  }

  getLocalProperty(key: string): string | boolean | null {
    try {
      if (typeof window === "undefined" || !defined(window.localStorage)) {
        return null;
      }
    } catch (_e) {
      // SecurityError can arise if 3rd party cookies are blocked in Chrome and we're served in an iFrame
      return null;
    }
    const v = window.localStorage.getItem(this.appName + "." + key);
    if (v === "true") {
      return true;
    } else if (v === "false") {
      return false;
    }
    return v;
  }

  setLocalProperty(key: string, value: string | boolean): boolean {
    try {
      if (typeof window === "undefined" || !defined(window.localStorage)) {
        return false;
      }
    } catch (_e) {
      return false;
    }
    window.localStorage.setItem(this.appName + "." + key, value.toString());
    return true;
  }
}

function generateInitializationUrl(
  baseUri: URI,
  initFragmentPaths: string[],
  url: string
): InitSource {
  if (url.toLowerCase().substring(url.length - 5) !== ".json") {
    return {
      options: initFragmentPaths.map((fragmentPath) => {
        return {
          initUrl: new URI(fragmentPath)
            .segment(url)
            .suffix("json")
            .absoluteTo(baseUri)
            .toString()
        };
      })
    };
  }
  return {
    initUrl: new URI(url).absoluteTo(baseUri).toString()
  };
}

async function interpretHash(
  terria: Terria,
  hashProperties: any,
  userProperties: Map<string, any>,
  baseUri: URI
) {
  if (isDefined(hashProperties.clean)) {
    runInAction(() => {
      terria.initSources.splice(0, terria.initSources.length);
    });
  }

  runInAction(() => {
    Object.keys(hashProperties).forEach(function (property) {
      if (
        [
          "clean",
          "hideWelcomeMessage",
          "experimentalNewUi",
          "start",
          "share"
        ].includes(property)
      )
        return;
      const propertyValue = hashProperties[property];
      if (defined(propertyValue) && propertyValue.length > 0) {
        userProperties.set(property, propertyValue);
      } else {
        const initSourceFile = generateInitializationUrl(
          baseUri,
          terria.configParameters.initFragmentPaths,
          property
        );
        terria.initSources.push({
          name: `InitUrl from applicationURL hash ${property}`,
          errorSeverity: TerriaErrorSeverity.Error,
          ...initSourceFile
        });
      }
    });
  });

  if (isDefined(hashProperties.hideWelcomeMessage)) {
    terria.configParameters.setValue(
      ConfigStrata.url,
      "showWelcomeMessage",
      false
    );
  }

  // Tries the new UI on any map, without changing its config
  if (isDefined(hashProperties.experimentalNewUi)) {
    terria.configParameters.setValue(
      ConfigStrata.url,
      "experimentalNewUi",
      true
    );
  }

  // a share link that hasn't been shortened: JSON embedded in URL (only works for small quantities of JSON)
  if (isDefined(hashProperties.start)) {
    try {
      const startData = JSON.parse(hashProperties.start);
      await interpretStartData(
        terria,
        startData,
        'Start data from hash `"#start"` value',
        TerriaErrorSeverity.Error,
        false // Hide conversion warning message - as we assume that people using #start are embedding terria.
      );
    } catch (e) {
      throw TerriaError.from(e, {
        message: {
          key: keyFromSelector(
            ($) => $.models.terria.parsingStartDataErrorMessage
          )
        },
        importance: -1
      });
    }
  }

  // Resolve #share=xyz with the share data service.
  if (
    hashProperties.share !== undefined &&
    terria.shareDataService !== undefined
  ) {
    const shareProps = await terria.shareDataService.resolveData(
      hashProperties.share
    );

    await interpretStartData(
      terria,
      shareProps,
      `Start data from sharelink \`"${hashProperties.share}"\``
    );
  }
}

async function interpretStartData(
  terria: Terria,
  startData: unknown,
  /** Name for startData initSources - this is only used for debugging purposes */
  name: string,
  /** Error severity to use for loading startData init sources - if not set, TerriaError will be propagated normally */
  errorSeverity?: TerriaErrorSeverity,
  showConversionWarning = true
) {
  if (isJsonObject(startData, false)) {
    // Convert startData to v8 if necessary
    let startDataV8: StartData | null;
    try {
      if (
        // If startData.version has version 0.x.x - user catalog-converter to convert startData
        "version" in startData &&
        typeof startData.version === "string" &&
        startData.version.startsWith("0")
      ) {
        const { convertShare } = await import("catalog-converter");
        const result = convertShare(startData);

        // Show warning messages if converted
        if (result.converted && showConversionWarning) {
          terria.notificationState.addNotificationToQueue({
            title: i18next.t(($) => $.share.convertNotificationTitle),
            message: shareConvertNotification(result.messages)
          });
        }
        startDataV8 = result.result;
      } else {
        startDataV8 = {
          ...startData,
          version: isJsonString(startData.version)
            ? startData.version
            : SHARE_VERSION,
          initSources: Array.isArray(startData.initSources)
            ? (startData.initSources.filter(
                (initSource) =>
                  isJsonString(initSource) || isJsonObject(initSource)
              ) as (string | JsonObject)[])
            : []
        };
      }

      if (startDataV8 !== null && Array.isArray(startDataV8.initSources)) {
        // Push startData.initSources to terria.initSources array
        // Note startData.initSources can be an initUrl (string) or initData (InitDataSource/JsonObject)
        // Terria.initSources are different to startData.initSources
        // They need to be transformed into appropriate `InitSource`
        runInAction(() => {
          terria.initSources.push(
            ...startDataV8!.initSources.map((initSource) =>
              isJsonString(initSource)
                ? // InitSourceFromUrl if string
                  {
                    name,
                    initUrl: initSource,
                    errorSeverity
                  }
                : // InitSourceFromData if Json Object
                  {
                    name,
                    data: initSource,
                    errorSeverity
                  }
            )
          );
        });

        // If initSources contain story - we disable the welcome message so there aren't too many modals/popups
        // We only check JSON share initSources - as URLs will be loaded in `forceLoadInitSources`
        if (
          startDataV8.initSources.some(
            (initSource) =>
              isJsonObject(initSource) &&
              Array.isArray(initSource.stories) &&
              initSource.stories.length
          )
        ) {
          terria.configParameters.setValue(
            ConfigStrata.override,
            "showWelcomeMessage",
            false
          );
        }
      }
    } catch (error) {
      throw TerriaError.from(error, {
        title: { key: keyFromSelector(($) => $.share.convertErrorTitle) },
        message: { key: keyFromSelector(($) => $.share.convertErrorMessage) }
      });
    }
  }
}

/**
 * Removes state that a later init source replaces anyway, so that e.g. a share
 * in the URL doesn't first show the config's default workbench and story.
 * Every init source replaces the workbench (and timeline), while stories and
 * initial camera are only replaced by a source that sets them.
 */
function withoutSupersededState(
  initSources: (InitSourceFromData | undefined)[]
): (InitSourceFromData | undefined)[] {
  let workbenchReplaced = false;
  let storiesReplaced = false;
  let initialCameraReplaced = false;
  return initSources
    .slice()
    .reverse()
    .map((initSource) => {
      if (!isDefined(initSource?.data)) return initSource;
      const data = { ...initSource.data };
      if (workbenchReplaced) {
        delete data.workbench;
        delete data.timeline;
      }
      if (storiesReplaced) delete data.stories;
      if (initialCameraReplaced) delete data.initialCamera;

      workbenchReplaced = true;
      storiesReplaced ||= Array.isArray(initSource.data.stories);
      initialCameraReplaced ||= isJsonObject(initSource.data.initialCamera);
      return { ...initSource, data };
    })
    .reverse();
}

function setCustomRequestSchedulerDomainLimits(
  customDomainLimits: ConfigParameters["customRequestSchedulerLimits"]
) {
  if (isDefined(customDomainLimits)) {
    Object.entries(customDomainLimits).forEach(([domain, limit]) => {
      RequestScheduler.requestsByServer[domain] = limit;
    });
  }
}

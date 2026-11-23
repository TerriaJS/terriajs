import { featureCollection } from "@turf/helpers";
import createTransformerAllowUndefined from "../../../Core/createTransformerAllowUndefined";
import { GeoJsonProperties, Geometry, GeometryCollection } from "geojson";
import i18next, { keyFromSelector } from "i18next";
import { computed, makeObservable, override, runInAction } from "mobx";
import JulianDate from "terriajs-cesium/Source/Core/JulianDate";
import WebMercatorTilingScheme from "terriajs-cesium/Source/Core/WebMercatorTilingScheme";
import URI from "urijs";
import { FeatureCollectionWithCrs } from "../../../Core/GeoJson";
import isDefined from "../../../Core/isDefined";
import loadJson from "../../../Core/loadJson";
import Result from "../../../Core/Result";
import { networkRequestError } from "../../../Core/TerriaError";
import ProtomapsImageryProvider from "../../../Map/ImageryProvider/ProtomapsImageryProvider";
import featureDataToGeoJson from "../../../Map/PickedFeatures/featureDataToGeoJson";
import { ProtomapsArcGisPbfSource } from "../../../Map/Vector/Protomaps/ProtomapsArcGisPbfSource";
import { tableStyleToProtomaps } from "../../../Map/Vector/Protomaps/tableStyleToProtomaps";
import GeoJsonMixin from "../../../ModelMixins/GeojsonMixin";
import { ImageryParts } from "../../../ModelMixins/MappableMixin";
import MinMaxLevelMixin from "../../../ModelMixins/MinMaxLevelMixin";
import ArcGisFeatureServerCatalogItemTraits from "../../../Traits/TraitsClasses/ArcGisFeatureServerCatalogItemTraits";
import CreateModel from "../../Definition/CreateModel";
import { ModelConstructorParameters } from "../../Definition/Model";
import TimeStepTransition from "../../TimeStepTransition";
import proxyCatalogItemUrl from "../proxyCatalogItemUrl";
import { ArcGisFeatureServerStratum } from "./ArcGisFeatureServerStratum";

export default class ArcGisFeatureServerCatalogItem extends MinMaxLevelMixin(
  GeoJsonMixin(CreateModel(ArcGisFeatureServerCatalogItemTraits))
) {
  static readonly type = "esri-featureServer";

  /** Keeps the previous tiled time step on screen until the new one has loaded, then cross-fades */
  private readonly tiledTimeStepTransition: TimeStepTransition;

  constructor(...args: ModelConstructorParameters) {
    super(...args);
    makeObservable(this);
    this.tiledTimeStepTransition = TimeStepTransition.whileMapItemsObserved(
      this,
      {
        current: () =>
          this.tileRequests
            ? this.tiledImageryParts(this.imageryProvider, this.opacity)
            : undefined,
        time: () => this.currentDiscreteJulianDate?.toString(),
        settings: () => this.crossFade
      }
    );
  }

  get type(): string {
    return ArcGisFeatureServerCatalogItem.type;
  }

  get typeName(): string {
    return i18next.t(($) => $.models.arcGisFeatureServerCatalogItem.name);
  }

  protected async forceLoadMetadata(): Promise<void> {
    if (this.strata.get(ArcGisFeatureServerStratum.stratumName) === undefined) {
      const stratum = await ArcGisFeatureServerStratum.load(this);
      runInAction(() => {
        this.strata.set(ArcGisFeatureServerStratum.stratumName, stratum);
      });
    }
  }

  protected async forceLoadGeojsonData(): Promise<
    FeatureCollectionWithCrs<Geometry | GeometryCollection, GeoJsonProperties>
  > {
    // If we are tiling requests, then we use the ProtomapsImageryProvider - see mapItems
    if (this.tileRequests) return featureCollection([]);

    const getEsriLayerJson = async (resultOffset?: number) => {
      const url = proxyCatalogItemUrl(
        this,
        this.buildEsriJsonUrl(resultOffset).throwIfUndefined().toString()
      );
      return await loadJson(url);
    };

    if (!this.supportsPagination) {
      // Make a single request without pagination
      return (
        featureDataToGeoJson(
          convertEsriDatesToIso(await getEsriLayerJson())
        ) ?? {
          type: "FeatureCollection",
          features: []
        }
      );
    }

    // Esri Feature Servers have a maximum limit to how many features they'll return at once, so for a service with many
    // features, we have to make multiple requests. We can't figure out how many features we need to request ahead of
    // time (there's an API for it but it times out for services with thousands of features), so we just keep trying
    // until we run out of features or hit the limit
    const featuresPerRequest = this.featuresPerRequest;
    const maxFeatures = this.maxFeatures;
    const combinedEsriLayerJson = await getEsriLayerJson(0);

    const mapObjectIds = (features: any) =>
      features.map(
        (feature: any) =>
          feature.attributes.OBJECTID ?? feature.attributes.objectid
      );
    const seenIDs: Set<string> = new Set(
      mapObjectIds(combinedEsriLayerJson.features)
    );

    let currentOffset = 0;
    let exceededTransferLimit = combinedEsriLayerJson.exceededTransferLimit;
    while (
      combinedEsriLayerJson.features.length <= maxFeatures &&
      exceededTransferLimit === true
    ) {
      currentOffset += featuresPerRequest;
      const newEsriLayerJson = await getEsriLayerJson(currentOffset);
      if (
        newEsriLayerJson.features === undefined ||
        newEsriLayerJson.features.length === 0
      ) {
        break;
      }

      const newIds: string[] = mapObjectIds(newEsriLayerJson.features);

      if (newIds.every((id: string) => seenIDs.has(id))) {
        // We're getting data that we've received already, assume have everything we need and stop fetching
        break;
      }

      newIds.forEach((id) => seenIDs.add(id));
      combinedEsriLayerJson.features = combinedEsriLayerJson.features.concat(
        newEsriLayerJson.features
      );
      exceededTransferLimit = newEsriLayerJson.exceededTransferLimit;

      if (exceededTransferLimit) {
        console.log("warning: exceeded transfer limit");
      }
    }

    return (
      featureDataToGeoJson(convertEsriDatesToIso(combinedEsriLayerJson)) ?? {
        type: "FeatureCollection",
        features: []
      }
    );
  }

  @override
  get discreteTimes() {
    if (!this.tileRequests) return super.discreteTimes;
    const stratum = this.strata.get(ArcGisFeatureServerStratum.stratumName) as
      | ArcGisFeatureServerStratum
      | undefined;
    return stratum?.tiledDiscreteTimes;
  }

  /** The `time` query parameter for tiled requests of the current time step */
  @computed get tiledTimeQuery() {
    return this.tiledTimeQueryForStep(this.currentDiscreteTimeIndex);
  }

  /**
   * The `time` query parameter for tiled requests of a time step: from the step to the next.
   * The server includes features whose time range touches either end, so it leaves out
   * 1ms at each end - otherwise features that end as this step starts would be included,
   * as would features that start with the next step.
   */
  private tiledTimeQueryForStep(index: number | undefined) {
    const steps = this.discreteTimesAsSortedJulianDates;
    if (!this.tileRequests || index === undefined || !steps?.[index]) return;
    const start = JulianDate.toDate(steps[index].time).getTime() + 1;
    const next = steps[index + 1]?.time;
    return next
      ? `${start},${JulianDate.toDate(next).getTime() - 1}`
      : `${start},null`;
  }

  /** The imagery provider for the current time step */
  @computed get imageryProvider() {
    const provider = this.createTiledImageryProvider(this.tiledTimeQuery);
    // Picking is disabled while a provider is the next or previous time step
    if (provider) provider.enablePickFeatures = true;
    return provider;
  }

  /**
   * The imagery provider for the next time step, while the timeline is playing. It is
   * rendered (but hidden) so it is ready to show when the time changes.
   */
  @computed get nextTiledImageryProvider() {
    if (!this.terria.timelineStack.contains(this) || this.isPaused) return;
    const time = this.tiledTimeQueryForStep(this.nextDiscreteTimeIndex);
    if (!time) return;
    const provider = this.createTiledImageryProvider(time);
    if (provider) provider.enablePickFeatures = false;
    return provider;
  }

  private tiledImageryParts(
    imageryProvider: ProtomapsImageryProvider | undefined,
    alpha: number
  ): ImageryParts | undefined {
    return imageryProvider
      ? {
          imageryProvider,
          show: this.show,
          alpha,
          clippingRectangle: this.clipToRectangle
            ? this.cesiumRectangle
            : undefined
        }
      : undefined;
  }

  // Memoised by time step (the `time` query), so the next time step's pre-rendered
  // provider is reused when it becomes the current one
  private createTiledImageryProvider = createTransformerAllowUndefined(
    (time: string | undefined) => this.createTiledImageryProviderForTime(time)
  );

  private createTiledImageryProviderForTime(time: string | undefined) {
    // Don't return an imagery provider if we haven't loaded metadata yet
    if (!this.strata.has(ArcGisFeatureServerStratum.stratumName)) {
      return undefined;
    }

    const { paintRules, labelRules } = tableStyleToProtomaps(this, false, true);

    const uri = this.buildEsriJsonUrl().logError(
      "Failed to create valid FeatureServer URL"
    );

    if (!uri) return;

    const url = proxyCatalogItemUrl(this, uri.toString());

    let provider = new ProtomapsImageryProvider({
      maximumZoom: this.getMaximumLevel(false),
      minimumZoom: this.getMinimumLevel(false),
      terria: this.terria,
      data: new ProtomapsArcGisPbfSource({
        url: url,
        outFields: [...this.outFields],
        featuresPerTileRequest: this.featuresPerTileRequest,
        maxRecordCountFactor: this.maxRecordCountFactor,
        maxTiledFeatures: this.maxTiledFeatures,
        tilingScheme: new WebMercatorTilingScheme(),
        enablePickFeatures: this.allowFeaturePicking,
        objectIdField: this.objectIdField,
        supportsQuantization: this.supportsQuantization,
        time
      }),
      id: this.uniqueId,
      paintRules,
      labelRules
    });

    provider = this.wrapImageryPickFeatures(provider);
    provider = this.updateRequestImage(provider);

    return provider;
  }

  @override
  get mapItems() {
    // If we aren't tiling requests, then we use GeoJsonMixin forceLoadGeojsonData
    if (!this.tileRequests) return super.mapItems;

    // Current and previous time steps, and the next one - hidden, but its tiles are still rendered
    return this.tiledTimeStepTransition.mapItems(
      this.tiledImageryParts(this.nextTiledImageryProvider, 0)
    );
  }

  @override
  get dataColumnMajor() {
    if (super.dataColumnMajor.length > 0) {
      return super.dataColumnMajor;
    }
    // If we are tiling requests, then we don't have geojson/tabular data
    // We have to populate columns with empty strings, otherwise TableMixin.tableColumns will be empty.
    return this.columns.map((column) => [column.name ?? ""]);
  }

  /**
   * Constructs the url for a request to a feature server
   * @param resultOffset Allows for pagination of results.
   *  See https://developers.arcgis.com/rest/services-reference/enterprise/query-feature-service-layer-.htm
   */
  buildEsriJsonUrl(resultOffset?: number) {
    const url = cleanUrl(this.url || "0d");
    const urlComponents = splitLayerIdFromPath(url);
    const layerId = urlComponents.layerId;

    if (!isDefined(layerId)) {
      return Result.error(
        networkRequestError({
          title: {
            key: keyFromSelector(
              ($) => $.models.arcGisFeatureServerCatalogItem.invalidServiceTitle
            )
          },
          message: {
            key: keyFromSelector(
              ($) =>
                $.models.arcGisFeatureServerCatalogItem.invalidServiceMessage
            )
          }
        })
      );
    }

    // We used to make a call to a different ArcGIS API endpoint
    // (https://developers.arcgis.com/rest/services-reference/enterprise/query-feature-service-.htm) which took a
    // `layerdef` parameter, which is more or less equivalent to `where`. To avoid breaking old catalog items, we need
    // to use `layerDef` if `where` hasn't been set
    const where = this.where === "1=1" ? this.layerDef : this.where;

    const uri = new URI(url)
      .segment("query")
      .addQuery("f", "json")
      .addQuery("where", where)
      .addQuery("outFields", "*")
      .addQuery("outSR", "4326");

    if (this.token) {
      uri.addQuery("token", this.token);
    }

    if (resultOffset !== undefined) {
      // Pagination specific parameters
      uri
        .addQuery("resultRecordCount", this.featuresPerRequest)
        .addQuery("resultOffset", resultOffset);
    }

    return new Result(uri);
  }
}

function splitLayerIdFromPath(url: string) {
  // MapServer layers expose the same query API as FeatureServer layers
  const regex = /^(.*(?:FeatureServer|MapServer))\/(\d+)/;
  const matches = url.match(regex);
  if (isDefined(matches) && matches !== null && matches.length > 2) {
    return {
      layerId: matches[2],
      urlWithoutLayerId: matches[1]
    };
  }
  return {
    urlWithoutLayerId: url
  };
}

/**
 * Esri JSON returns `esriFieldTypeDate` values as epoch milliseconds, which
 * TableColumn can't parse as dates. Convert them (in place) to ISO strings so
 * date fields can be used as time columns.
 */
function convertEsriDatesToIso(esriLayerJson: any) {
  const dateFields: string[] = (esriLayerJson?.fields ?? [])
    .filter((field: any) => field.type === "esriFieldTypeDate")
    .map((field: any) => field.name);
  if (dateFields.length === 0) return esriLayerJson;

  for (const feature of esriLayerJson.features ?? []) {
    const attributes = feature.attributes;
    if (!attributes) continue;
    for (const name of dateFields) {
      const value = attributes[name];
      if (typeof value === "number" && Number.isFinite(value)) {
        attributes[name] = new Date(value).toISOString();
      }
    }
  }
  return esriLayerJson;
}

function cleanUrl(url: string): string {
  // Strip off the search portion of the URL
  const uri = new URI(url);
  uri.search("");
  return uri.toString();
}

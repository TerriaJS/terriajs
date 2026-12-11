import L, { LatLngBounds, LatLngBoundsLiteral, PolylineOptions } from "leaflet";
import AssociativeArray from "terriajs-cesium/Source/Core/AssociativeArray";
import Cartesian2 from "terriajs-cesium/Source/Core/Cartesian2";
import Cartesian3 from "terriajs-cesium/Source/Core/Cartesian3";
import Color from "terriajs-cesium/Source/Core/Color";
import destroyObject from "terriajs-cesium/Source/Core/destroyObject";
import Ellipsoid from "terriajs-cesium/Source/Core/Ellipsoid";
import JulianDate from "terriajs-cesium/Source/Core/JulianDate";
import CesiumMath from "terriajs-cesium/Source/Core/Math";
import PolygonHierarchy from "terriajs-cesium/Source/Core/PolygonHierarchy";
import Rectangle from "terriajs-cesium/Source/Core/Rectangle";
import DataSource from "terriajs-cesium/Source/DataSources/DataSource";
import Entity from "terriajs-cesium/Source/DataSources/Entity";
import EntityCluster from "terriajs-cesium/Source/DataSources/EntityCluster";
import EntityCollection from "terriajs-cesium/Source/DataSources/EntityCollection";
import PolylineDashMaterialProperty from "terriajs-cesium/Source/DataSources/PolylineDashMaterialProperty";
import PolylineGlowMaterialProperty from "terriajs-cesium/Source/DataSources/PolylineGlowMaterialProperty";
import Property from "terriajs-cesium/Source/DataSources/Property";
import LabelStyle from "terriajs-cesium/Source/Scene/LabelStyle";
import isDefined from "../../Core/isDefined";
import { convertCesiumDashNumberToDashArray } from "../../Models/Catalog/Esri/esriStyleToTableStyle";
import {
  BillboardCanvasLayer,
  BillboardImageCache,
  BillboardItem,
  getLabelImage,
  LabelImageOptions,
  labelImageKey
} from "./LeafletBillboardCanvas";
import LeafletScene from "./LeafletScene";

interface PointDetails {
  layer?: L.CircleMarker;
  lastPosition: Cartesian3;
  lastPixelSize: number;
  lastColor: Color;
  lastOutlineColor: Color;
  lastOutlineWidth: number;
}

interface PolygonDetails {
  layer?: L.Polygon;
  lastHierarchy?: PolygonHierarchy;
  lastFill?: boolean;
  lastFillColor: Color;
  lastOutline?: boolean;
  lastOutlineColor: Color;
}

interface RectangleDetails {
  layer?: L.Rectangle;
  lastFill?: boolean;
  lastFillColor: Color;
  lastOutline?: boolean;
  lastOutlineColor: Color;
}

interface BillboardDetails {
  /** The billboard on this visualizer's canvas (has getLatLng, for getLatLngBounds) */
  layer?: BillboardItem<Entity>;
  /** Icon options last drawn (or being drawn), so unchanged billboards aren't redrawn every frame. */
  lastImageUrl?: string;
  lastColor?: Color;
  /** Incremented per redraw, so a slow image load can't overwrite a newer icon. */
  drawId?: number;
}

interface LabelDetails {
  /** The label on this visualizer's canvas (has getLatLng, for getLatLngBounds) */
  layer?: BillboardItem<Entity>;
  lastImageKey?: string;
}

interface PolylineDetails {
  layer?: L.Polyline;
}

interface EntityDetails {
  /** Billboard and/or label drawn and nothing about them can change over time; skipped by update() until the entity changes. */
  staticEntity?: boolean;
  point?: PointDetails;
  polygon?: PolygonDetails;
  billboard?: BillboardDetails;
  label?: LabelDetails;
  polyline?: PolylineDetails;
  rectangle?: RectangleDetails;
}

interface EntityHash {
  [key: string]: EntityDetails;
}

const defaultColor = Color.WHITE;
const defaultOutlineColor = Color.BLACK;
const defaultOutlineWidth = 1.0;
const defaultPixelSize = 5.0;
const defaultWidth = 5.0;

//NOT IMPLEMENTED
// Path primitive - no need identified
// Ellipse primitive - no need identified
// Ellipsoid primitive - 3d prim - no plans for this
// Model primitive - 3d prim - no plans for this

/**
 * A variable to store what sort of bounds our leaflet map has been looking at
 * 0 = a normal extent
 * 1 = zoomed in close to the east/left of anti-meridian
 * 2 = zoomed in close to the west/right of the anti-meridian
 * When this value changes we'll need to recompute the location of our points
 * to help them wrap around the anti-meridian
 */
let prevBoundsType = 0;

/**
 * A {@link Visualizer} which maps {@link Entity#point} to Leaflet primitives.
 **/
class LeafletGeomVisualizer {
  private readonly _featureGroup: L.FeatureGroup;
  private readonly _entitiesToVisualize: AssociativeArray<Entity>;
  private readonly _entityHash: EntityHash;
  private readonly _billboardPane: string;
  private _billboards: BillboardCanvasLayer<Entity> | undefined;
  private readonly _billboardImages = new BillboardImageCache();
  /**
   * Entities update() must visit: all except drawn static billboards. Rebuilt (when undefined)
   * after collection changes or when a billboard becomes static, so update() doesn't step
   * through hundreds of thousands of unchanging billboards on every frame.
   */
  private _dynamicEntities: Entity[] | undefined;
  private _stackOrder = 0;
  /** Labels are rendered at this device pixel ratio */
  private _devicePixelRatio = window.devicePixelRatio || 1;

  constructor(
    readonly leafletScene: LeafletScene,
    readonly entityCollection: EntityCollection
  ) {
    entityCollection.collectionChanged.addEventListener(
      this._onCollectionChanged,
      this
    );
    this._featureGroup = L.featureGroup().addTo(leafletScene.map);
    this._billboardPane = getBillboardPane(leafletScene.map);
    this._entitiesToVisualize = new AssociativeArray();
    this._entityHash = {};

    this._onCollectionChanged(
      entityCollection,
      entityCollection.values,
      [],
      []
    );
  }

  /** Canvas the billboards are drawn on, created when the first billboard is shown */
  private get billboards(): BillboardCanvasLayer<Entity> {
    if (!this._billboards) {
      this._billboards = new BillboardCanvasLayer<Entity>(
        {
          click: (entity, event) => featureClicked(this, entity, event),
          mousedown: (entity, event) => featureMousedown(this, entity, event)
        },
        { pane: this._billboardPane }
      ).addTo(this.leafletScene.map);
      this._billboards.setZIndex(this._stackOrder);
    }
    return this._billboards;
  }

  /** Called by LeafletDataSourceDisplay so billboard canvases stack in workbench order */
  setStackOrder(order: number) {
    if (order !== this._stackOrder) {
      this._stackOrder = order;
      this._billboards?.setZIndex(order);
    }
  }

  private _onCollectionChanged(
    _entityCollection: EntityCollection,
    added: Entity[],
    removed: Entity[],
    changed: Entity[]
  ) {
    let entity;
    const featureGroup = this._featureGroup;
    const entities = this._entitiesToVisualize;
    this._dynamicEntities = undefined;
    const entityHash = this._entityHash;

    for (let i = added.length - 1; i > -1; i--) {
      entity = added[i];
      if (
        ((isDefined(entity.point) ||
          isDefined(entity.billboard) ||
          isDefined(entity.label)) &&
          isDefined(entity.position)) ||
        isDefined(entity.polyline) ||
        isDefined(entity.polygon) ||
        isDefined(entity.rectangle)
      ) {
        entities.set(entity.id, entity);
        entityHash[entity.id] = {};
      }
    }

    for (let i = changed.length - 1; i > -1; i--) {
      entity = changed[i];
      if (
        ((isDefined(entity.point) ||
          isDefined(entity.billboard) ||
          isDefined(entity.label)) &&
          isDefined(entity.position)) ||
        isDefined(entity.polyline) ||
        isDefined(entity.polygon) ||
        isDefined(entity.rectangle)
      ) {
        entities.set(entity.id, entity);
        entityHash[entity.id] = entityHash[entity.id] || {};
        entityHash[entity.id].staticEntity = false;
      } else {
        cleanEntity(entity, featureGroup, this._billboards, entityHash);
        entities.remove(entity.id);
      }
    }

    for (let i = removed.length - 1; i > -1; i--) {
      entity = removed[i];
      cleanEntity(entity, featureGroup, this._billboards, entityHash);
      entities.remove(entity.id);
    }
  }

  /**
   * Updates the primitives created by this visualizer to match their
   * Entity counterpart at the given time.
   *
   */
  public update(time: JulianDate): boolean {
    const entityHash = this._entityHash;

    // After a browser zoom or a move to another screen, update every entity once, so static
    // labels are rendered again at the new ratio instead of being stretched
    const devicePixelRatio = window.devicePixelRatio || 1;
    if (devicePixelRatio !== this._devicePixelRatio) {
      this._devicePixelRatio = devicePixelRatio;
      for (const id in entityHash) {
        entityHash[id].staticEntity = false;
      }
      this._dynamicEntities = undefined;
    }

    const bounds = this.leafletScene.map.getBounds();
    let applyLocalisedAntiMeridianFix = false;
    let currentBoundsType = 0;
    if (_isCloseToEasternAntiMeridian(bounds)) {
      applyLocalisedAntiMeridianFix = true;
      currentBoundsType = 1;
    } else if (_isCloseToWesternAntiMeridian(bounds)) {
      applyLocalisedAntiMeridianFix = true;
      currentBoundsType = 2;
    }

    // Near the anti-meridian every entity's position depends on the view
    let entities: Entity[];
    if (applyLocalisedAntiMeridianFix) {
      entities = this._entitiesToVisualize.values;
    } else {
      this._dynamicEntities ??= this._entitiesToVisualize.values.filter(
        (entity) => !entityHash[entity.id]?.staticEntity
      );
      entities = this._dynamicEntities;
    }

    for (let i = 0, len = entities.length; i < len; i++) {
      const entity = entities[i];
      const entityDetails = entityHash[entity.id];

      // Unchanged static billboards and labels need no work; reading every property of
      // thousands of them on every frame was a large part of each frame.
      if (entityDetails.staticEntity && !applyLocalisedAntiMeridianFix) {
        continue;
      }

      if (isDefined(entity.point)) {
        this._updatePoint(
          entity,
          time,
          entityHash,
          entityDetails,
          applyLocalisedAntiMeridianFix === true ? bounds : undefined,
          prevBoundsType !== currentBoundsType
        );
      }
      if (isDefined(entity.billboard)) {
        this._updateBillboard(
          entity,
          time,
          entityHash,
          entityDetails,
          applyLocalisedAntiMeridianFix === true ? bounds : undefined
        );
      }
      if (isDefined(entity.label)) {
        this._updateLabel(
          entity,
          time,
          entityHash,
          entityDetails,
          applyLocalisedAntiMeridianFix === true ? bounds : undefined
        );
      }
      if (isDefined(entity.polyline)) {
        this._updatePolyline(entity, time, entityHash, entityDetails);
      }
      if (isDefined(entity.polygon)) {
        this._updatePolygon(entity, time, entityHash, entityDetails);
      }
      if (isDefined(entity.rectangle)) {
        this._updateRectangle(entity, time, entityHash, entityDetails);
      }

      // Anti-meridian positions depend on the current view
      const isStatic =
        !applyLocalisedAntiMeridianFix && isStaticCanvasEntity(entity);
      if (isStatic !== !!entityDetails.staticEntity) {
        this._dynamicEntities = undefined;
      }
      entityDetails.staticEntity = isStatic;
    }
    prevBoundsType = currentBoundsType;
    return true;
  }

  private _updatePoint(
    entity: Entity,
    time: JulianDate,
    _entityHash: EntityHash,
    entityDetails: EntityDetails,
    bounds: LatLngBounds | undefined,
    boundsJustChanged: boolean
  ) {
    const featureGroup = this._featureGroup;
    const pointGraphics = entity.point!;

    const show =
      entity.isAvailable(time) &&
      getValueOrDefault(pointGraphics.show, time, true);
    if (!show) {
      cleanPoint(entity, featureGroup, entityDetails);
      return;
    }

    let details = entityDetails.point;
    if (!isDefined(details)) {
      details = entityDetails.point = {
        layer: undefined,
        lastPosition: new Cartesian3(),
        lastPixelSize: 1,
        lastColor: new Color(),
        lastOutlineColor: new Color(),
        lastOutlineWidth: 1
      };
    }

    const position = getValueOrUndefined(entity.position, time);
    if (!isDefined(position)) {
      cleanPoint(entity, featureGroup, entityDetails);
      return;
    }

    const pixelSize = getValueOrDefault(
      pointGraphics.pixelSize,
      time,
      defaultPixelSize
    );
    const color = getValueOrDefault(pointGraphics.color, time, defaultColor);
    const outlineColor = getValueOrDefault(
      pointGraphics.outlineColor,
      time,
      defaultOutlineColor
    );
    const outlineWidth = getValueOrDefault(
      pointGraphics.outlineWidth,
      time,
      defaultOutlineWidth
    );

    let layer = details.layer;

    if (!isDefined(layer)) {
      const pointOptions = {
        radius: pixelSize / 2.0,
        fillColor: color.toCssColorString(),
        fillOpacity: color.alpha,
        color: outlineColor.toCssColorString(),
        weight: outlineWidth,
        opacity: outlineColor.alpha
      };

      layer = details.layer = L.circleMarker(
        positionToLatLng(position, bounds),
        pointOptions
      );
      layer.on("click", featureClicked.bind(undefined, this, entity));
      layer.on("mousedown", featureMousedown.bind(undefined, this, entity));
      featureGroup.addLayer(layer);

      Cartesian3.clone(position, details.lastPosition);
      details.lastPixelSize = pixelSize;
      Color.clone(color, details.lastColor);
      Color.clone(outlineColor, details.lastOutlineColor);
      details.lastOutlineWidth = outlineWidth;

      return layer;
    }

    if (
      !Cartesian3.equals(position, details.lastPosition) ||
      boundsJustChanged
    ) {
      layer.setLatLng(positionToLatLng(position, bounds));
      Cartesian3.clone(position, details.lastPosition);
    }

    if (pixelSize !== details.lastPixelSize) {
      layer.setRadius(pixelSize / 2.0);
      details.lastPixelSize = pixelSize;
    }

    const options = layer.options;
    let applyStyle = false;

    if (!Color.equals(color, details.lastColor)) {
      options.fillColor = color.toCssColorString();
      options.fillOpacity = color.alpha;
      Color.clone(color, details.lastColor);
      applyStyle = true;
    }

    if (!Color.equals(outlineColor, details.lastOutlineColor)) {
      options.color = outlineColor.toCssColorString();
      options.opacity = outlineColor.alpha;
      Color.clone(outlineColor, details.lastOutlineColor);
      applyStyle = true;
    }

    if (outlineWidth !== details.lastOutlineWidth) {
      options.weight = outlineWidth;
      details.lastOutlineWidth = outlineWidth;
      applyStyle = true;
    }

    if (applyStyle) {
      layer.setStyle(options);
    }
  }

  private _updateBillboard(
    entity: Entity,
    time: JulianDate,
    _entityHash: EntityHash,
    entityDetails: EntityDetails,
    bounds: LatLngBounds | undefined
  ) {
    const markerGraphics = entity.billboard!;
    let position;

    let details = entityDetails.billboard;
    if (!isDefined(details)) {
      details = entityDetails.billboard = {
        layer: undefined
      };
    }

    let show =
      entity.isAvailable(time) &&
      getValueOrDefault(markerGraphics.show, time, true);
    if (show) {
      position = getValueOrUndefined(entity.position, time);
      show = isDefined(position);
    }
    if (!show) {
      cleanBillboard(entity, this._billboards, entityDetails);
      return;
    }

    const latlng = positionToLatLng(position, bounds);
    const image: any = getValue(markerGraphics.image, time);
    const height: number | undefined = getValue(markerGraphics.height, time);
    const width: number | undefined = getValue(markerGraphics.width, time);
    const color = getValueOrDefault(markerGraphics.color, time, defaultColor);
    const scale = getValueOrDefault(markerGraphics.scale, time, 1.0);
    const verticalOrigin = getValueOrDefault(
      markerGraphics.verticalOrigin,
      time,
      0
    );
    const horizontalOrigin = getValueOrDefault(
      markerGraphics.horizontalOrigin,
      time,
      0
    );
    const pixelOffset = getValueOrDefault(
      markerGraphics.pixelOffset,
      time,
      Cartesian2.ZERO
    );
    const rotationValue = getValueOrDefault(markerGraphics.rotation, time, 0);
    // Cesium billboard rotation is counter-clockwise; the canvas rotates clockwise. (Table
    // styles turn clockwise degrees into counter-clockwise radians, so 2π means no rotation;
    // draw any whole turn unrotated.)
    const angle = CesiumMath.negativePiToPi(rotationValue);
    const rotation = Math.abs(angle) > CesiumMath.EPSILON7 ? -angle : 0;

    let imageUrl: string | undefined;
    if (isDefined(image)) {
      if (typeof image === "string") {
        imageUrl = image;
      } else if (isDefined(image.toDataURL)) {
        imageUrl = image.toDataURL();
      } else if (isDefined(image.url)) {
        imageUrl = image.url;
      } else {
        imageUrl = image.src;
      }
    }

    const billboards = this.billboards;
    let item = details.layer;
    let changed = false;
    if (!isDefined(item)) {
      item = details.layer = new BillboardItem<Entity>(entity, latlng);
      billboards.setItem(entity.id, item);
    } else if (!item.latlng.equals(latlng)) {
      billboards.moveItem(item, latlng);
    }

    // Reload the image only when it, or its tint, changes
    if (imageUrl !== details.lastImageUrl || !color.equals(details.lastColor)) {
      details.lastImageUrl = imageUrl;
      details.lastColor = Color.clone(color, details.lastColor);
      const drawId = (details.drawId = (details.drawId ?? 0) + 1);
      const billboardDetails = details;
      const billboardItem = item;
      if (isDefined(imageUrl)) {
        this._billboardImages.load(imageUrl, color).then(
          (img) => {
            // Skip if a newer image has been requested since
            if (billboardDetails.drawId !== drawId) return;
            billboardItem.image = img;
            billboardItem.imageWidth =
              (img as HTMLImageElement).naturalWidth || img.width;
            billboardItem.imageHeight =
              (img as HTMLImageElement).naturalHeight || img.height;
            billboards.redraw();
          },
          () => {}
        );
      } else {
        item.image = undefined;
        changed = true;
      }
    }

    if (
      item.width !== width ||
      item.height !== height ||
      item.scale !== scale ||
      item.horizontalOrigin !== horizontalOrigin ||
      item.verticalOrigin !== verticalOrigin ||
      item.pixelOffsetX !== pixelOffset.x ||
      item.pixelOffsetY !== pixelOffset.y ||
      item.rotation !== rotation
    ) {
      item.width = width;
      item.height = height;
      item.scale = scale;
      item.horizontalOrigin = horizontalOrigin;
      item.verticalOrigin = verticalOrigin;
      item.pixelOffsetX = pixelOffset.x;
      item.pixelOffsetY = pixelOffset.y;
      item.rotation = rotation;
      changed = true;
    }

    if (changed) {
      billboards.redraw();
    }
  }

  private _updateLabel(
    entity: Entity,
    time: JulianDate,
    _entityHash: EntityHash,
    entityDetails: EntityDetails,
    bounds: LatLngBounds | undefined
  ) {
    const labelGraphics = entity.label!;
    let position;

    let details = entityDetails.label;
    if (!isDefined(details)) {
      details = entityDetails.label = {
        layer: undefined
      };
    }

    let show =
      entity.isAvailable(time) &&
      getValueOrDefault(labelGraphics.show, time, true);
    if (show) {
      position = getValueOrUndefined(entity.position, time);
      show = isDefined(position);
    }
    const text = show ? getValue<string>(labelGraphics.text, time) : undefined;
    if (!isDefined(text) || text === "") {
      cleanLabel(entity, this._billboards, entityDetails);
      return;
    }

    const latlng = positionToLatLng(position, bounds);
    const style = getValueOrDefault<LabelStyle>(
      labelGraphics.style,
      time,
      LabelStyle.FILL
    );
    const imageOptions: LabelImageOptions = {
      font: getValueOrDefault(labelGraphics.font, time, "30px sans-serif"),
      fill: style !== LabelStyle.OUTLINE,
      stroke: style !== LabelStyle.FILL,
      fillColor: getValueOrDefault(labelGraphics.fillColor, time, defaultColor),
      strokeColor: getValueOrDefault(
        labelGraphics.outlineColor,
        time,
        defaultOutlineColor
      ),
      strokeWidth: getValueOrDefault(
        labelGraphics.outlineWidth,
        time,
        defaultOutlineWidth
      ),
      backgroundColor: getValueOrDefault(
        labelGraphics.backgroundColor,
        time,
        Color.TRANSPARENT
      )
    };
    const scale = getValueOrDefault(labelGraphics.scale, time, 1.0);
    const verticalOrigin = getValueOrDefault(
      labelGraphics.verticalOrigin,
      time,
      0
    );
    const horizontalOrigin = getValueOrDefault(
      labelGraphics.horizontalOrigin,
      time,
      0
    );
    const pixelOffset = getValueOrDefault(
      labelGraphics.pixelOffset,
      time,
      Cartesian2.ZERO
    );

    const billboards = this.billboards;
    let item = details.layer;
    let changed = false;
    if (!isDefined(item)) {
      item = details.layer = new BillboardItem<Entity>(entity, latlng);
      item.isLabel = true;
      billboards.setItem(labelItemId(entity), item);
    } else if (!item.latlng.equals(latlng)) {
      billboards.moveItem(item, latlng);
    }

    const dpr = window.devicePixelRatio || 1;
    const imageKey = labelImageKey(text, imageOptions, dpr);
    if (imageKey !== details.lastImageKey) {
      details.lastImageKey = imageKey;
      const image = getLabelImage(imageKey, text, imageOptions, dpr);
      item.image = image;
      item.imageWidth = image ? image.width / dpr : 0;
      item.imageHeight = image ? image.height / dpr : 0;
      changed = true;
    }

    if (
      item.scale !== scale ||
      item.horizontalOrigin !== horizontalOrigin ||
      item.verticalOrigin !== verticalOrigin ||
      item.pixelOffsetX !== pixelOffset.x ||
      item.pixelOffsetY !== pixelOffset.y
    ) {
      item.scale = scale;
      item.horizontalOrigin = horizontalOrigin;
      item.verticalOrigin = verticalOrigin;
      item.pixelOffsetX = pixelOffset.x;
      item.pixelOffsetY = pixelOffset.y;
      changed = true;
    }

    if (changed) {
      billboards.redraw();
    }
  }

  private _updateRectangle(
    entity: Entity,
    time: JulianDate,
    _entityHash: EntityHash,
    entityDetails: EntityDetails
  ) {
    const featureGroup = this._featureGroup;
    const rectangleGraphics = entity.rectangle;

    if (!isDefined(rectangleGraphics)) {
      return;
    }

    const show =
      entity.isAvailable(time) &&
      getValueOrDefault(rectangleGraphics.show, time, true);

    const rectangleCoordinates = rectangleGraphics.coordinates?.getValue(
      time
    ) as Rectangle;

    if (!show || !isDefined(rectangleCoordinates)) {
      cleanRectangle(entity, featureGroup, entityDetails);
      return;
    }

    const rectangleBounds: LatLngBoundsLiteral = [
      [
        CesiumMath.toDegrees(rectangleCoordinates.south),
        CesiumMath.toDegrees(rectangleCoordinates.west)
      ],
      [
        CesiumMath.toDegrees(rectangleCoordinates.north),
        CesiumMath.toDegrees(rectangleCoordinates.east)
      ]
    ];

    let details = entityDetails.rectangle;
    if (!isDefined(details)) {
      details = entityDetails.rectangle = {
        layer: undefined,
        lastFill: undefined,
        lastFillColor: new Color(),
        lastOutline: undefined,
        lastOutlineColor: new Color()
      };
    }
    const fill = getValueOrDefault(
      rectangleGraphics.fill as unknown as Property,
      time,
      true
    );
    const outline = getValueOrDefault(rectangleGraphics.outline, time, true);
    let dashArray;
    if (rectangleGraphics.outline instanceof PolylineDashMaterialProperty) {
      dashArray = getDashArray(rectangleGraphics.outline, time);
    }

    const outlineWidth = getValueOrDefault(
      rectangleGraphics.outlineWidth as unknown as Property,
      time,
      defaultOutlineWidth
    );

    const outlineColor = getValueOrDefault(
      rectangleGraphics.outlineColor as unknown as Property,
      time,
      defaultOutlineColor
    );

    const material = getValueOrUndefined(
      rectangleGraphics.material as unknown as Property,
      time
    );
    let fillColor;
    if (isDefined(material) && isDefined(material.color)) {
      fillColor = material.color;
    } else {
      fillColor = defaultColor;
    }

    let layer = details.layer;
    if (!isDefined(layer)) {
      const polygonOptions: PolylineOptions = {
        fill: fill,
        fillColor: fillColor.toCssColorString(),
        fillOpacity: fillColor.alpha,
        weight: outline ? outlineWidth : 0.0,
        color: outlineColor.toCssColorString(),
        opacity: outlineColor.alpha
      };

      if (outline && dashArray) {
        polygonOptions.dashArray = dashArray
          .map((x) => x * outlineWidth)
          .join(",");
      }

      layer = details.layer = L.rectangle(rectangleBounds, polygonOptions);

      layer.on("click", featureClicked.bind(undefined, this, entity));
      layer.on("mousedown", featureMousedown.bind(undefined, this, entity));
      featureGroup.addLayer(layer);

      details.lastFill = fill;
      details.lastOutline = outline;
      Color.clone(fillColor, details.lastFillColor);
      Color.clone(outlineColor, details.lastOutlineColor);

      return;
    }

    const options = layer.options;
    let applyStyle = false;

    if (fill !== details.lastFill) {
      options.fill = fill;
      details.lastFill = fill;
      applyStyle = true;
    }

    if (outline !== details.lastOutline) {
      options.weight = outline ? outlineWidth : 0.0;
      details.lastOutline = outline;
      applyStyle = true;
    }

    if (!Color.equals(fillColor, details.lastFillColor)) {
      options.fillColor = fillColor.toCssColorString();
      options.fillOpacity = fillColor.alpha;
      Color.clone(fillColor, details.lastFillColor);
      applyStyle = true;
    }

    if (!Color.equals(outlineColor, details.lastOutlineColor)) {
      options.color = outlineColor.toCssColorString();
      options.opacity = outlineColor.alpha;
      Color.clone(outlineColor, details.lastOutlineColor);
      applyStyle = true;
    }

    if (!layer.getBounds().equals(rectangleBounds)) {
      layer.setBounds(rectangleBounds);
    }

    if (applyStyle) {
      layer.setStyle(options);
    }
  }

  private _updatePolygon(
    entity: Entity,
    time: JulianDate,
    _entityHash: EntityHash,
    entityDetails: EntityDetails
  ) {
    const featureGroup = this._featureGroup;
    const polygonGraphics = entity.polygon!;

    const show =
      entity.isAvailable(time) &&
      getValueOrDefault(polygonGraphics.show, time, true);
    if (!show) {
      cleanPolygon(entity, featureGroup, entityDetails);
      return;
    }

    let details = entityDetails.polygon;
    if (!isDefined(details)) {
      details = entityDetails.polygon = {
        layer: undefined,
        lastHierarchy: undefined,
        lastFill: undefined,
        lastFillColor: new Color(),
        lastOutline: undefined,
        lastOutlineColor: new Color()
      };
    }

    const hierarchy = getValueOrUndefined(polygonGraphics.hierarchy, time);
    if (!isDefined(hierarchy)) {
      cleanPolygon(entity, featureGroup, entityDetails);
      return;
    }

    const fill = getValueOrDefault(
      polygonGraphics.fill as unknown as Property,
      time,
      true
    );
    const outline = getValueOrDefault(polygonGraphics.outline, time, true);
    let dashArray;
    if (polygonGraphics.outline instanceof PolylineDashMaterialProperty) {
      dashArray = getDashArray(polygonGraphics.outline, time);
    }

    const outlineWidth = getValueOrDefault(
      polygonGraphics.outlineWidth as unknown as Property,
      time,
      defaultOutlineWidth
    );

    const outlineColor = getValueOrDefault(
      polygonGraphics.outlineColor as unknown as Property,
      time,
      defaultOutlineColor
    );

    const material = getValueOrUndefined(
      polygonGraphics.material as unknown as Property,
      time
    );
    let fillColor;
    if (isDefined(material) && isDefined(material.color)) {
      fillColor = material.color;
    } else {
      fillColor = defaultColor;
    }

    let layer = details.layer;
    if (!isDefined(layer)) {
      const polygonOptions: PolylineOptions = {
        fill: fill,
        fillColor: fillColor.toCssColorString(),
        fillOpacity: fillColor.alpha,
        weight: outline ? outlineWidth : 0.0,
        color: outlineColor.toCssColorString(),
        opacity: outlineColor.alpha
      };

      if (outline && dashArray) {
        polygonOptions.dashArray = dashArray
          .map((x) => x * outlineWidth)
          .join(",");
      }

      layer = details.layer = L.polygon(
        hierarchyToLatLngs(hierarchy),
        polygonOptions
      );
      layer.on("click", featureClicked.bind(undefined, this, entity));
      layer.on("mousedown", featureMousedown.bind(undefined, this, entity));
      featureGroup.addLayer(layer);

      details.lastHierarchy = hierarchy;
      details.lastFill = fill;
      details.lastOutline = outline;
      Color.clone(fillColor, details.lastFillColor);
      Color.clone(outlineColor, details.lastOutlineColor);

      return;
    }

    if (hierarchy !== details.lastHierarchy) {
      layer.setLatLngs(hierarchyToLatLngs(hierarchy));
      details.lastHierarchy = hierarchy;
    }

    const options = layer.options;
    let applyStyle = false;

    if (fill !== details.lastFill) {
      options.fill = fill;
      details.lastFill = fill;
      applyStyle = true;
    }

    if (outline !== details.lastOutline) {
      options.weight = outline ? outlineWidth : 0.0;
      details.lastOutline = outline;
      applyStyle = true;
    }

    if (!Color.equals(fillColor, details.lastFillColor)) {
      options.fillColor = fillColor.toCssColorString();
      options.fillOpacity = fillColor.alpha;
      Color.clone(fillColor, details.lastFillColor);
      applyStyle = true;
    }

    if (!Color.equals(outlineColor, details.lastOutlineColor)) {
      options.color = outlineColor.toCssColorString();
      options.opacity = outlineColor.alpha;
      Color.clone(outlineColor, details.lastOutlineColor);
      applyStyle = true;
    }

    if (applyStyle) {
      layer.setStyle(options);
    }
  }

  private _updatePolyline(
    entity: Entity,
    time: JulianDate,
    _entityHash: EntityHash,
    entityDetails: EntityDetails
  ) {
    const polylineGraphics = entity.polyline!;
    const featureGroup = this._featureGroup;
    let positions, polyline;

    let details = entityDetails.polyline;
    if (!isDefined(details)) {
      details = entityDetails.polyline = {
        layer: undefined
      };
    }

    const geomLayer = details.layer;

    let show =
      entity.isAvailable(time) &&
      getValueOrDefault(polylineGraphics.show, time, true);
    if (show) {
      positions = getValueOrUndefined(polylineGraphics.positions, time);
      show = isDefined(positions);
    }
    if (!show) {
      cleanPolyline(entity, featureGroup, entityDetails);
      return;
    }

    const carts = Ellipsoid.WGS84.cartesianArrayToCartographicArray(positions);
    const latlngs = [];
    for (let p = 0; p < carts.length; p++) {
      latlngs.push(
        L.latLng(
          CesiumMath.toDegrees(carts[p].latitude),
          CesiumMath.toDegrees(carts[p].longitude)
        )
      );
    }

    let color;
    let dashArray: number[] | undefined;
    let width: number;
    if (polylineGraphics.material instanceof PolylineGlowMaterialProperty) {
      color = defaultColor;
      width = defaultWidth;
    } else {
      const material = polylineGraphics.material.getValue(time);
      if (isDefined(material)) {
        color = material.color;
      }
      color = color || defaultColor;
      width = getValueOrDefault(
        polylineGraphics.width as unknown as Property,
        time,
        defaultWidth
      );
    }
    if (polylineGraphics.material instanceof PolylineDashMaterialProperty) {
      dashArray = getDashArray(polylineGraphics.material, time);
    }

    const polylineOptions: PolylineOptions = {
      color: color.toCssColorString(),
      weight: width,
      opacity: color.alpha
    };

    if (dashArray) {
      polylineOptions.dashArray = dashArray.map((x) => x * width).join(",");
    }

    if (!isDefined(geomLayer)) {
      if (latlngs.length > 0) {
        polyline = L.polyline(latlngs, polylineOptions);
        polyline.on("click", featureClicked.bind(undefined, this, entity));
        polyline.on(
          "mousedown",
          featureMousedown.bind(undefined, this, entity)
        );
        featureGroup.addLayer(polyline);
        details.layer = polyline;
      }
    } else {
      polyline = geomLayer;
      const curLatLngs = polyline.getLatLngs();
      let bPosChange = latlngs.length !== curLatLngs.length;
      for (let i = 0; i < curLatLngs.length && !bPosChange; i++) {
        const latlng = curLatLngs[i];
        if (latlng instanceof L.LatLng && !latlng.equals(latlngs[i])) {
          bPosChange = true;
        }
      }
      if (bPosChange) {
        polyline.setLatLngs(latlngs);
      }

      for (const prop in polylineOptions) {
        if (
          (polylineOptions as any)[prop] !== (polyline.options as any)[prop]
        ) {
          polyline.setStyle(polylineOptions);
          break;
        }
      }
    }
  }

  /**
   * Returns true if this object was destroyed; otherwise, false.
   *
   */
  isDestroyed(): boolean {
    return false;
  }

  /**
   * Removes and destroys all primitives created by this instance.
   */
  destroy() {
    const entities = this._entitiesToVisualize.values;
    const entityHash = this._entityHash;

    for (let i = entities.length - 1; i > -1; i--) {
      cleanEntity(
        entities[i],
        this._featureGroup,
        this._billboards,
        entityHash
      );
    }

    this.entityCollection.collectionChanged.removeEventListener(
      this._onCollectionChanged,
      this
    );
    this.leafletScene.map.removeLayer(this._featureGroup);
    if (this._billboards) {
      this.leafletScene.map.removeLayer(this._billboards);
    }
    this._billboardImages.destroy();
    return destroyObject(this);
  }

  /**
   * Computes the rectangular bounds which encloses the collection of
   * entities to be visualized.
   */
  getLatLngBounds(): LatLngBounds | undefined {
    let result: LatLngBounds | undefined;

    Object.keys(this._entityHash).forEach((entityId) => {
      const entityDetails: any = this._entityHash[entityId];

      Object.keys(entityDetails).forEach((primitiveId) => {
        const primitive = entityDetails[primitiveId];

        if (isDefined(primitive.layer)) {
          if (isDefined(primitive.layer.getBounds)) {
            const bounds = primitive.layer.getBounds();
            if (isDefined(bounds)) {
              result =
                result === undefined
                  ? L.latLngBounds(bounds.getSouthWest(), bounds.getNorthEast())
                  : result.extend(bounds);
            }
          }
          if (isDefined(primitive.layer.getLatLng)) {
            const latLng = primitive.layer.getLatLng();
            if (isDefined(latLng)) {
              result =
                result === undefined
                  ? L.latLngBounds([latLng])
                  : result.extend(latLng);
            }
          }
        }
      });
    });

    return result;
  }
}

function getDashArray(
  material: PolylineDashMaterialProperty,
  time: JulianDate
): number[] {
  const dashPattern = material.dashPattern
    ? material.dashPattern.getValue(time)
    : undefined;

  return convertCesiumDashNumberToDashArray(dashPattern);
}

function cleanEntity(
  entity: Entity,
  group: L.FeatureGroup,
  billboards: BillboardCanvasLayer<Entity> | undefined,
  entityHash: EntityHash
) {
  const details = entityHash[entity.id];

  cleanPoint(entity, group, details);
  cleanPolygon(entity, group, details);
  cleanBillboard(entity, billboards, details);
  cleanLabel(entity, billboards, details);
  cleanPolyline(entity, group, details);

  delete entityHash[entity.id];
}

function cleanPoint(
  _entity: Entity,
  group: L.FeatureGroup,
  details: EntityDetails
) {
  if (isDefined(details.point) && isDefined(details.point.layer)) {
    group.removeLayer(details.point.layer);
    details.point = undefined;
  }
}

function cleanPolygon(
  _entity: Entity,
  group: L.FeatureGroup,
  details: EntityDetails
) {
  if (isDefined(details.polygon) && isDefined(details.polygon.layer)) {
    group.removeLayer(details.polygon.layer);
    details.polygon = undefined;
  }
}

function cleanBillboard(
  entity: Entity,
  billboards: BillboardCanvasLayer<Entity> | undefined,
  details: EntityDetails
) {
  if (isDefined(details.billboard)) {
    billboards?.removeItem(entity.id);
    details.billboard = undefined;
  }
}

function cleanLabel(
  entity: Entity,
  billboards: BillboardCanvasLayer<Entity> | undefined,
  details: EntityDetails
) {
  if (isDefined(details.label)) {
    billboards?.removeItem(labelItemId(entity));
    details.label = undefined;
  }
}

/** Canvas item id for an entity's label (its billboard uses the entity id) */
function labelItemId(entity: Entity) {
  return `${entity.id}:label`;
}

function cleanPolyline(
  _entity: Entity,
  group: L.FeatureGroup,
  details: EntityDetails
) {
  if (isDefined(details.polyline) && isDefined(details.polyline.layer)) {
    group.removeLayer(details.polyline.layer);
    details.polyline = undefined;
  }
}

function cleanRectangle(
  _entity: Entity,
  group: L.FeatureGroup,
  details: EntityDetails
) {
  if (isDefined(details.rectangle) && isDefined(details.rectangle.layer)) {
    group.removeLayer(details.rectangle.layer);
    details.rectangle = undefined;
  }
}

function _isCloseToEasternAntiMeridian(bounds: LatLngBounds) {
  const w = bounds.getWest();
  const e = bounds.getEast();
  if (w > 140 && (e < -140 || e > 180)) {
    return true;
  }
  return false;
}

function _isCloseToWesternAntiMeridian(bounds: LatLngBounds) {
  const w = bounds.getWest();
  const e = bounds.getEast();
  if ((w > 180 || w < -140) && e < -140) {
    return true;
  }
  return false;
}

function positionToLatLng(
  position: Cartesian3,
  bounds: LatLngBounds | undefined
) {
  const cartographic = Ellipsoid.WGS84.cartesianToCartographic(position);
  let lon = CesiumMath.toDegrees(cartographic.longitude);
  if (bounds !== undefined) {
    if (_isCloseToEasternAntiMeridian(bounds)) {
      if (lon < -140) {
        lon = lon + 360;
      }
    } else if (_isCloseToWesternAntiMeridian(bounds)) {
      if (lon > 140) {
        lon = lon - 360;
      }
    }
  }
  return L.latLng(CesiumMath.toDegrees(cartographic.latitude), lon);
}

function hierarchyToLatLngs(hierarchy: PolygonHierarchy) {
  const holes: L.LatLng[][] = [];
  const positions = Array.isArray(hierarchy) ? hierarchy : hierarchy.positions;
  if (hierarchy.holes.length > 0) {
    hierarchy.holes.forEach((hole) => {
      holes.push(convertEntityPositionsToLatLons(hole.positions));
    });
    return [convertEntityPositionsToLatLons(positions), ...holes];
  } else {
    return convertEntityPositionsToLatLons(positions);
  }
}

/**
 * Whether an entity is only drawn on the canvas (billboard and/or label) and nothing about it
 * varies with time, so once drawn it only needs updating when the entity itself changes
 * (reported through collectionChanged).
 */
function isStaticCanvasEntity(entity: Entity): boolean {
  const { billboard, label } = entity;
  if (
    (!isDefined(billboard) && !isDefined(label)) ||
    isDefined(entity.availability) ||
    isDefined(entity.point) ||
    isDefined(entity.polyline) ||
    isDefined(entity.polygon) ||
    isDefined(entity.rectangle)
  ) {
    return false;
  }
  const isConstant = (property: Property | undefined) =>
    !isDefined(property) || property.isConstant;
  const billboardIsConstant =
    !isDefined(billboard) ||
    (isConstant(billboard.show) &&
      isConstant(billboard.image) &&
      isConstant(billboard.width) &&
      isConstant(billboard.height) &&
      isConstant(billboard.color) &&
      isConstant(billboard.scale) &&
      isConstant(billboard.horizontalOrigin) &&
      isConstant(billboard.verticalOrigin) &&
      isConstant(billboard.pixelOffset) &&
      isConstant(billboard.rotation));
  const labelIsConstant =
    !isDefined(label) ||
    (isConstant(label.show) &&
      isConstant(label.text) &&
      isConstant(label.font) &&
      isConstant(label.style) &&
      isConstant(label.fillColor) &&
      isConstant(label.outlineColor) &&
      isConstant(label.outlineWidth) &&
      isConstant(label.backgroundColor) &&
      isConstant(label.scale) &&
      isConstant(label.horizontalOrigin) &&
      isConstant(label.verticalOrigin) &&
      isConstant(label.pixelOffset));
  return isConstant(entity.position) && billboardIsConstant && labelIsConstant;
}

const BILLBOARD_PANE = "terriaBillboardPane";

/** Billboard opacity while zooming, and how quickly they fade out at the start and back in at the end */
const ZOOM_OPACITY = 0.3;
const ZOOM_FADE_OUT_MS = 80;
const ZOOM_FADE_IN_MS = 200;

/**
 * Creates (once per map) the pane that billboard canvases are drawn in, and dims it while
 * zooming. Returns the pane name.
 */
function getBillboardPane(map: L.Map): string {
  if (map.getPane(BILLBOARD_PANE)) {
    return BILLBOARD_PANE;
  }
  const pane = map.createPane(BILLBOARD_PANE);
  // Same stacking as Leaflet's marker pane
  pane.style.zIndex = "600";
  // Own compositor layer, so changing its opacity is cheap
  pane.style.willChange = "opacity";

  map.on("zoomanim", () => {
    pane.style.transition = `opacity ${ZOOM_FADE_OUT_MS}ms ease-out`;
    pane.style.opacity = String(ZOOM_OPACITY);
  });
  map.on("zoom viewreset zoomend", () => {
    if (pane.style.opacity !== "") {
      pane.style.transition = `opacity ${ZOOM_FADE_IN_MS}ms ease-in`;
      pane.style.opacity = "";
    }
  });
  return BILLBOARD_PANE;
}

function featureClicked(
  visualizer: LeafletGeomVisualizer,
  entity: Entity,
  event: L.LeafletEvent
) {
  visualizer.leafletScene.featureClicked.raiseEvent(entity, event);
}

function featureMousedown(
  visualizer: LeafletGeomVisualizer,
  entity: Entity,
  event: L.LeafletEvent
) {
  visualizer.leafletScene.featureMousedown.raiseEvent(entity, event);
}

function getValue<T>(
  property: Property | undefined,
  time: JulianDate
): T | undefined {
  if (isDefined(property)) {
    return property.getValue(time);
  }
}

function getValueOrDefault<T>(
  property: Property | undefined,
  time: JulianDate,
  defaultValue: T
): T {
  if (isDefined(property)) {
    const value = property.getValue(time);
    if (isDefined(value)) {
      return value;
    }
  }
  return defaultValue;
}

function getValueOrUndefined(property: Property | undefined, time: JulianDate) {
  if (isDefined(property)) {
    return property.getValue(time);
  }
}

function convertEntityPositionsToLatLons(positions: Cartesian3[]): L.LatLng[] {
  const carts = Ellipsoid.WGS84.cartesianArrayToCartographicArray(positions);
  const latlngs: L.LatLng[] = [];
  let lastLongitude;
  for (let p = 0; p < carts.length; p++) {
    let lon = CesiumMath.toDegrees(carts[p].longitude);

    if (lastLongitude !== undefined) {
      if (lastLongitude - lon > 180) {
        lon = lon + 360;
      } else if (lastLongitude - lon < -180) {
        lon = lon - 360;
      }
    }

    latlngs.push(L.latLng(CesiumMath.toDegrees(carts[p].latitude), lon));
    lastLongitude = lon;
  }
  return latlngs;
}

export default class LeafletVisualizer {
  visualizersCallback(
    leafletScene: LeafletScene,
    _entityCluster: EntityCluster | undefined,
    dataSource: DataSource
  ) {
    const entities = dataSource.entities;
    return [new LeafletGeomVisualizer(leafletScene, entities)];
  }
}

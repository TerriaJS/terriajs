import i18next from "i18next";
import { action, makeObservable, observable } from "mobx";
import ArcType from "terriajs-cesium/Source/Core/ArcType";
import Cartesian3 from "terriajs-cesium/Source/Core/Cartesian3";
import Ellipsoid from "terriajs-cesium/Source/Core/Ellipsoid";
import EllipsoidGeodesic from "terriajs-cesium/Source/Core/EllipsoidGeodesic";
import EllipsoidTangentPlane from "terriajs-cesium/Source/Core/EllipsoidTangentPlane";
import CesiumMath from "terriajs-cesium/Source/Core/Math";
import PolygonGeometryLibrary from "terriajs-cesium/Source/Core/PolygonGeometryLibrary";
import PolygonHierarchy from "terriajs-cesium/Source/Core/PolygonHierarchy";
import VertexFormat from "terriajs-cesium/Source/Core/VertexFormat";
import CustomDataSource from "terriajs-cesium/Source/DataSources/CustomDataSource";
import filterOutUndefined from "../../Core/filterOutUndefined";
import Terria from "../../Models/Terria";
import UserDrawing from "../../Models/UserDrawing";

/** The distance along a path over the earth's surface, in metres */
export const pathDistance = (positions: readonly Cartesian3[]): number =>
  positions.slice(1).reduce((total, position, i) => {
    const geodesic = new EllipsoidGeodesic(
      Ellipsoid.WGS84.cartesianToCartographic(positions[i]),
      Ellipsoid.WGS84.cartesianToCartographic(position)
    );
    return total + geodesic.surfaceDistance;
  }, 0);

/** The area inside a shape on the earth's surface, in square metres */
export const polygonArea = (positions: readonly Cartesian3[]): number => {
  if (positions.length < 3) {
    return 0;
  }
  // Cesium triangulates the shape over the earth's surface, and Heron's formula adds up the triangles
  const tangentPlane = EllipsoidTangentPlane.fromPoints(
    [...positions],
    Ellipsoid.WGS84
  );
  const { polygons } = PolygonGeometryLibrary.polygonsFromHierarchy(
    new PolygonHierarchy([...positions]),
    false,
    tangentPlane.projectPointsOntoPlane.bind(tangentPlane),
    false,
    Ellipsoid.WGS84
  );
  const geometry = PolygonGeometryLibrary.createGeometryFromPositions(
    Ellipsoid.WGS84,
    polygons[0],
    undefined,
    CesiumMath.RADIANS_PER_DEGREE,
    true,
    VertexFormat.POSITION_ONLY,
    ArcType.GEODESIC
  );
  const vertices = geometry.attributes.position.values;
  const vertex = (index: number) =>
    new Cartesian3(
      vertices[index * 3],
      vertices[index * 3 + 1],
      vertices[index * 3 + 2]
    );
  const indices = Array.from(geometry.indices ?? [], Number);
  let area = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [p, q, r] = indices.slice(i, i + 3).map(vertex);
    const a = Cartesian3.distance(p, q);
    const b = Cartesian3.distance(q, r);
    const c = Cartesian3.distance(r, p);
    const s = (a + b + c) / 2;
    area += Math.sqrt(s * (s - a) * (s - b) * (s - c));
  }
  return area;
};

const withThousands = (value: number): string =>
  value.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** A distance in metres, or in kilometres from 1 km, to 2 decimal places */
export const formatDistance = (metres: number): string => {
  if (metres <= 0) {
    return "";
  }
  const [value, unit] = metres > 999 ? [metres / 1000, "km"] : [metres, "m"];
  return `${withThousands(value)} ${unit}`;
};

/** An area in square metres, or in square kilometres from 1 km², to 2 decimal places */
export const formatArea = (squareMetres: number): string => {
  if (squareMetres <= 0) {
    return "";
  }
  const [value, unit] =
    squareMetres > 999999
      ? [squareMetres / 1000000, "km"]
      : [squareMetres, "m"];
  return `${withThousands(value)} ${unit}\u00B2`;
};

interface MeasurementOptions {
  /** Let the user close the points into a shape, by clicking the first point, to measure its area */
  measureArea?: boolean;
}

/** The distance along points a user clicks on the map, and optionally the area inside them */
export class Measurement {
  @observable active = false;
  @observable distanceMetres = 0;
  @observable areaMetresSquared = 0;
  private readonly drawing: UserDrawing;

  constructor(
    private readonly terria: Terria,
    { measureArea = false }: MeasurementOptions = {}
  ) {
    makeObservable(this);
    this.drawing = new UserDrawing({
      terria,
      messageHeader: () => i18next.t(($) => $.measure.measureTool),
      allowPolygon: measureArea,
      onPointClicked: this.measure,
      onPointMoved: this.measure,
      onCleanUp: this.reset,
      onMakeDialogMessage: () =>
        filterOutUndefined([
          formatDistance(this.distanceMetres),
          formatArea(this.areaMetresSquared) || undefined
        ]).join("<br>")
    });
  }

  @action
  start(): void {
    this.drawing.enterDrawMode();
    this.active = true;
  }

  stop(): void {
    this.drawing.endDrawing();
  }

  @action.bound
  private measure(points: CustomDataSource): void {
    const time = this.terria.timelineClock.currentTime;
    const positions = filterOutUndefined(
      points.entities.values.map((point) => point.position?.getValue(time))
    );
    const closed = this.drawing.closeLoop;
    this.distanceMetres = pathDistance(
      closed ? [...positions, positions[0]] : positions
    );
    this.areaMetresSquared = closed ? polygonArea(positions) : 0;
  }

  @action.bound
  private reset(): void {
    this.active = false;
    this.distanceMetres = 0;
    this.areaMetresSquared = 0;
  }
}

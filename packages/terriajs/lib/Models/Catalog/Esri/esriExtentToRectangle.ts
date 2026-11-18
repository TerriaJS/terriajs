import proj4 from "proj4";
import Proj4Definitions from "../../../Map/Vector/Proj4Definitions";
import { RectangleCoordinates } from "../../FunctionParameters/RectangleParameter";
import { Extent } from "./ArcGisInterfaces";

const WGS84 = "EPSG:4326";

/**
 * Longest WKT given to proj4. Real ones are a few hundred to a few thousand
 * characters; the text comes from whatever server the layer points at.
 */
const MAX_WKT_LENGTH = 20000;

/**
 * Projection of an extent as proj4 accepts it. Servers that use a
 * projection without an EPSG code describe it only as WKT, which proj4
 * reads directly.
 */
function sourceProjection(
  spatialReference: Extent["spatialReference"]
): string | undefined {
  // `latestWkid` first, then `wkid`: Terria may have a definition for one
  // and not the other.
  const codes = [spatialReference?.latestWkid, spatialReference?.wkid].filter(
    (code) => code !== undefined
  );
  if (codes.some((code) => `${code}` === "4326")) return WGS84;
  const definition = codes
    .map((code) => Proj4Definitions[`EPSG:${code}`])
    .find((found) => found !== undefined);
  const wkt = spatialReference?.wkt;
  return definition ?? (wkt && wkt.length <= MAX_WKT_LENGTH ? wkt : undefined);
}

/** Web Mercator x at ±180° */
const WEB_MERCATOR_MAX_X = 20037508.342789244;

const WEB_MERCATOR = ["EPSG:3857", "EPSG:900913", "EPSG:3785", "EPSG:102113"];

/** Whether a `Proj4Definitions` value is Web Mercator (102100 maps to 3857) */
function isWebMercator(source: string) {
  return WEB_MERCATOR.includes(source);
}

/**
 * How far past the edge of the world a Web Mercator x may be and still be
 * held at the edge. Servers round a world-wide extent to a little past it
 * (eg the NOAA NDFD layers, about 200 m), and unheld it would wrap round to
 * -179.99°. A box further past the edge really does cross the 180° line.
 */
const WEB_MERCATOR_OVERSHOOT = 1000;

function withinWebMercator(extent: Extent): Extent {
  const hold = (x: number) =>
    Math.abs(x) > WEB_MERCATOR_MAX_X &&
    Math.abs(x) <= WEB_MERCATOR_MAX_X + WEB_MERCATOR_OVERSHOOT
      ? Math.sign(x) * WEB_MERCATOR_MAX_X
      : x;
  return { ...extent, xmin: hold(extent.xmin), xmax: hold(extent.xmax) };
}

const clamp = (value: number, limit: number) =>
  Math.max(-limit, Math.min(limit, value));

/** A rectangle within the world's limits, as Cesium requires. */
function withinWorld({
  west,
  south,
  east,
  north
}: RectangleCoordinates): RectangleCoordinates {
  return {
    west: clamp(west, 180),
    south: clamp(south, 90),
    east: clamp(east, 180),
    north: clamp(north, 90)
  };
}

const WHOLE_WORLD: RectangleCoordinates = {
  west: -180,
  south: -90,
  east: 180,
  north: 90
};

/**
 * Points converted along each side of the box. In a curved projection a
 * box's widest points in degrees are along its sides, not at its corners.
 */
const POINTS_PER_SIDE = 64;

type Point = [number, number];

/** The box's outline, walked round once, in its own projection. */
function outline({ xmin, ymin, xmax, ymax }: Extent): Point[] {
  const corners: Point[] = [
    [xmin, ymin],
    [xmax, ymin],
    [xmax, ymax],
    [xmin, ymax]
  ];
  return corners.flatMap(([x0, y0], side) => {
    const [x1, y1] = corners[(side + 1) % corners.length];
    return Array.from({ length: POINTS_PER_SIDE }, (_, step): Point => {
      const t = step / POINTS_PER_SIDE;
      return [x0 + t * (x1 - x0), y0 + t * (y1 - y0)];
    });
  });
}

/** Converts points from the extent's projection to degrees, and back. */
interface Converter {
  forward(point: Point): number[];
  inverse(point: Point): number[];
}

/** A point in degrees, or null where the projection can't place it. */
function toDegrees(converter: Converter, point: Point): Point | null {
  try {
    const [lon, lat] = converter.forward(point);
    return Number.isFinite(lon) && Number.isFinite(lat) ? [lon, lat] : null;
  } catch {
    return null;
  }
}

/** Where a point in degrees falls in the extent's projection, or null. */
function toSource(converter: Converter, point: Point): Point | null {
  try {
    const [x, y] = converter.inverse(point);
    return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
  } catch {
    return null;
  }
}

/** Longitudes at which a pole's place in the extent's projection is checked. */
const POLE_LONGITUDES = Array.from({ length: 24 }, (_, i) => -180 + i * 15);

/**
 * Whether a pole falls inside the box, so the box reaches it on every side.
 * A pole can be a point (a polar projection) or a line (a conic one), so
 * places along it are checked, and the box holds it if any is strictly
 * inside.
 */
function holdsPole(converter: Converter, extent: Extent, lat: 90 | -90) {
  return POLE_LONGITUDES.some((lon) => {
    const place = toSource(converter, [lon, lat]);
    if (!place) return false;
    const [x, y] = place;
    return (
      extent.xmin < x && x < extent.xmax && extent.ymin < y && y < extent.ymax
    );
  });
}

/**
 * West and east of longitudes walked round an outline. An outline that
 * jumps across the 180° line gets every longitude: much of Terria can't
 * handle a rectangle whose west is east of its east.
 */
function westAndEast(lons: number[]): { west: number; east: number } {
  const crosses = lons.some(
    (lon, index) => Math.abs(lons[(index + 1) % lons.length] - lon) > 180
  );
  if (crosses) return { west: -180, east: 180 };
  return { west: Math.min(...lons), east: Math.max(...lons) };
}

/** How far past ±180° a box in degrees may reach and still end on the line. */
const DEGREES_OVERSHOOT = 0.001;

/**
 * A box already in degrees, given its corners on WGS84. Its edges on the
 * ±180° line stay there: shifted to another datum they would wrap round. A
 * box that runs past the line, or whose west is east of its east, crosses
 * it, and gets every longitude.
 */
function fromDegrees(
  { xmin, xmax }: Extent,
  [west, south]: Point,
  [east, north]: Point
): RectangleCoordinates {
  const crosses =
    xmin < -180 - DEGREES_OVERSHOOT ||
    xmax > 180 + DEGREES_OVERSHOOT ||
    xmin > xmax;
  if (crosses) return withinWorld({ west: -180, south, east: 180, north });
  return withinWorld({
    west: xmin <= -180 ? -180 : west,
    south,
    east: xmax >= 180 ? 180 : east,
    north
  });
}

/**
 * The extent in degrees, or undefined when it isn't numbers (an empty
 * layer's), or its projection is unknown, or none of it can be converted.
 * In a projected system the whole outline is converted, not just two
 * corners. A box partly past the edge of what its projection can show (a
 * worldwide layer kept in a projection made for Europe) covers the whole
 * world.
 */
export function esriExtentToRectangle(
  extent: Extent
): RectangleCoordinates | undefined {
  // ArcGIS gives an empty layer's extent as "NaN".
  const sides = [extent.xmin, extent.ymin, extent.xmax, extent.ymax];
  if (!sides.every((side) => Number.isFinite(side))) return undefined;

  const source = sourceProjection(extent.spatialReference);
  if (source === undefined) return undefined;

  if (source === WGS84) {
    return fromDegrees(
      extent,
      [extent.xmin, extent.ymin],
      [extent.xmax, extent.ymax]
    );
  }

  let converter: Converter;
  let geographic: boolean;
  try {
    // Built once: each point would otherwise build the projection again,
    // and parse its WKT again.
    converter = proj4(source, WGS84);
    geographic = proj4.Proj(source).names.includes("longlat");
  } catch {
    return undefined;
  }

  // A box already in degrees, on another datum, only shifts a little.
  if (geographic) {
    const southWest = toDegrees(converter, [extent.xmin, extent.ymin]);
    const northEast = toDegrees(converter, [extent.xmax, extent.ymax]);
    if (!southWest || !northEast) return undefined;
    return fromDegrees(extent, southWest, northEast);
  }

  const box = isWebMercator(source) ? withinWebMercator(extent) : extent;
  const points = outline(box).map((point) => toDegrees(converter, point));
  const placed = points.filter((point): point is Point => point !== null);
  if (placed.length === 0) return undefined;
  if (placed.length < points.length) return WHOLE_WORLD;

  const lats = placed.map(([, lat]) => lat);
  const northPole = holdsPole(converter, box, 90);
  const southPole = holdsPole(converter, box, -90);
  const { west, east } =
    northPole || southPole
      ? { west: -180, east: 180 }
      : westAndEast(placed.map(([lon]) => lon));
  return withinWorld({
    west,
    south: southPole ? -90 : Math.min(...lats),
    east,
    north: northPole ? 90 : Math.max(...lats)
  });
}

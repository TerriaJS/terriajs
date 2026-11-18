import { esriExtentToRectangle } from "../../../../lib/Models/Catalog/Esri/esriExtentToRectangle";
import Proj4Definitions from "../../../../lib/Map/Vector/Proj4Definitions";

// Illinois State Plane East, as ArcGIS Server reports a projection that has
// no EPSG code it recognises.
const ILLINOIS_EAST_WKT =
  'PROJCS["NAD_1983_HARN_StatePlane_Illinois_East_FIPS_1201",GEOGCS["GCS_North_American_1983_HARN",DATUM["D_North_American_1983_HARN",SPHEROID["GRS_1980",6378137.0,298.257222101]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",984250.0],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",-88.33333333333333],PARAMETER["Scale_Factor",0.999975],PARAMETER["Latitude_Of_Origin",36.66666666666666],UNIT["Foot_US",0.3048006096012192]]';

describe("esriExtentToRectangle", function () {
  it("keeps an extent already in degrees", function () {
    const rectangle = esriExtentToRectangle({
      xmin: 140,
      ymin: -38,
      xmax: 150,
      ymax: -28,
      spatialReference: { wkid: 4326 }
    });

    expect(rectangle).toEqual({ west: 140, south: -38, east: 150, north: -28 });
  });

  it("converts an extent given by EPSG code", function () {
    const rectangle = esriExtentToRectangle({
      xmin: -20037508.342789244,
      ymin: -20037508.342789244,
      xmax: 20037508.342789244,
      ymax: 20037508.342789244,
      spatialReference: { wkid: 102100, latestWkid: 3857 }
    });

    expect(rectangle?.west).toBeCloseTo(-180, 6);
    expect(rectangle?.east).toBeCloseTo(180, 6);
    expect(rectangle?.north).toBeCloseTo(85.0511, 3);
  });

  it("converts an extent whose projection is given only as WKT", function () {
    const rectangle = esriExtentToRectangle({
      xmin: 1023791.2043204177,
      ymin: 1852418.2998271778,
      xmax: 1043929.8445876744,
      ymax: 1872694.875986676,
      spatialReference: { wkt: ILLINOIS_EAST_WKT }
    });

    expect(rectangle?.west).toBeCloseTo(-88.188, 3);
    expect(rectangle?.south).toBeCloseTo(41.752, 3);
    expect(rectangle?.east).toBeCloseTo(-88.114, 3);
    expect(rectangle?.north).toBeCloseTo(41.808, 3);
  });

  describe("in a projection looked up when needed", function () {
    // As the projection lookup adds them, for projections Terria doesn't ship.
    const looked = {
      "EPSG:3035":
        "+proj=laea +lat_0=52 +lon_0=10 +x_0=4321000 +y_0=3210000 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m",
      "EPSG:2193":
        "+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m",
      // ED50, in degrees, which proj4 shifts to WGS84.
      "EPSG:4230":
        "+proj=longlat +ellps=intl +towgs84=-87,-98,-121,0,0,0,0 +no_defs",
      // Mercator centred on the Pacific.
      "EPSG:3832":
        "+proj=merc +lon_0=150 +k=1 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs",
      "EPSG:3031":
        "+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0 +k=1 +x_0=0 +y_0=0 +datum=WGS84 +units=m",
      // An Arctic Albers, where the pole is a curved line, not a point.
      "EPSG:999001":
        "+proj=aea +lat_0=90 +lon_0=0 +lat_1=60 +lat_2=80 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs"
    };

    beforeEach(function () {
      Object.assign(Proj4Definitions, looked);
    });

    afterEach(function () {
      for (const code of Object.keys(looked)) delete Proj4Definitions[code];
    });

    it("converts the whole outline of a large box, not just two corners", function () {
      // EU regions with the overseas ones, kept in a projection for Europe.
      // Its two corners alone give latitudes -30 to 38, missing most of Europe.
      const rectangle = esriExtentToRectangle({
        xmin: -2824432.12,
        ymin: -3076239.81,
        xmax: 10026108.83,
        ymax: 5415981.73,
        spatialReference: { wkid: 3035, latestWkid: 3035 }
      });

      expect(rectangle?.south).toBeCloseTo(-29.86, 1);
      expect(rectangle?.north).toBeGreaterThan(71);
      expect(rectangle?.west).toBeLessThan(-80);
      expect(rectangle?.east).toBeGreaterThan(93);
    });

    it("covers the whole world when the box runs past what its projection can show", function () {
      // A worldwide layer kept in the same projection for Europe.
      const rectangle = esriExtentToRectangle({
        xmin: -5142442.87,
        ymin: -5433689.35,
        xmax: 16641330.59,
        ymax: 14680530.06,
        spatialReference: { wkid: 3035 }
      });

      expect(rectangle).toEqual({
        west: -180,
        south: -90,
        east: 180,
        north: 90
      });
    });

    it("gives a box across the 180° line every longitude, keeping its latitudes", function () {
      // New Zealand with the Chatham Islands.
      const rectangle = esriExtentToRectangle({
        xmin: 1090000,
        ymin: 4740000,
        xmax: 2470000,
        ymax: 6200000,
        spatialReference: { wkid: 2193 }
      });

      expect(rectangle?.west).toBe(-180);
      expect(rectangle?.east).toBe(180);
      expect(rectangle?.south).toBeGreaterThan(-48);
      expect(rectangle?.north).toBeLessThan(-33);
    });

    it("keeps a world-wide box in degrees on a shifted datum world-wide", function () {
      const rectangle = esriExtentToRectangle({
        xmin: -180,
        ymin: -90,
        xmax: 180,
        ymax: 90,
        spatialReference: { wkid: 4230 }
      });

      expect(rectangle?.west).toBe(-180);
      expect(rectangle?.east).toBe(180);
    });

    it("covers every longitude for a whole-world box not centred on 0°", function () {
      const rectangle = esriExtentToRectangle({
        xmin: -20037508.342789244,
        ymin: -15000000,
        xmax: 20037508.342789244,
        ymax: 15000000,
        spatialReference: { wkid: 3832 }
      });

      expect(rectangle?.west).toBe(-180);
      expect(rectangle?.east).toBe(180);
    });

    it("reaches all the way round and to the pole where the pole is a line inside the box", function () {
      const rectangle = esriExtentToRectangle({
        xmin: -2100000,
        ymin: -2100000,
        xmax: 2100000,
        ymax: 2100000,
        spatialReference: { wkid: 999001 }
      });

      expect(rectangle?.north).toBe(90);
      expect(rectangle?.west).toBe(-180);
      expect(rectangle?.east).toBe(180);
    });

    it("reaches all the way round and to the pole for a box holding a pole", function () {
      const rectangle = esriExtentToRectangle({
        xmin: -3000000,
        ymin: -3000000,
        xmax: 3000000,
        ymax: 3000000,
        spatialReference: { wkid: 3031 }
      });

      expect(rectangle?.south).toBe(-90);
      expect(rectangle?.west).toBe(-180);
      expect(rectangle?.east).toBe(180);
      expect(rectangle?.north).toBeCloseTo(-52.3, 1);
    });
  });

  it("gives a Web Mercator box across the 180° line every longitude", function () {
    // New Zealand with the Chatham Islands: its east edge is past 180°.
    const rectangle = esriExtentToRectangle({
      xmin: 18479035.47,
      ymin: -6106854.83,
      xmax: 20482786.31,
      ymax: -4028802.03,
      spatialReference: { wkid: 102100, latestWkid: 3857 }
    });

    expect(rectangle?.west).toBe(-180);
    expect(rectangle?.east).toBe(180);
    expect(rectangle?.south).toBeCloseTo(-48, 0);
  });

  it("converts a Web Mercator box wholly past 180° to where it is", function () {
    // The Chatham Islands alone.
    const rectangle = esriExtentToRectangle({
      xmin: 20380000,
      ymin: -5600000,
      xmax: 20480000,
      ymax: -5400000,
      spatialReference: { wkid: 102100, latestWkid: 3857 }
    });

    expect(rectangle?.west).toBeCloseTo(-176.9, 1);
    expect(rectangle?.east).toBeCloseTo(-176.0, 1);
  });

  it("keeps a world-wide Web Mercator box within the world's limits", function () {
    const rectangle = esriExtentToRectangle({
      xmin: -20037508.342789244,
      ymin: -20037508.342789244,
      xmax: 20037508.342789244,
      ymax: 20037508.342789244,
      spatialReference: { wkid: 102113 }
    });

    expect(rectangle?.west).toBeGreaterThanOrEqual(-180);
    expect(rectangle?.east).toBeLessThanOrEqual(180);
    expect(rectangle?.east).toBeCloseTo(180, 6);
  });

  it("holds a Web Mercator box a little past the edge at the edge, so it covers the world", function () {
    const rectangle = esriExtentToRectangle({
      xmin: -20037507.0672,
      ymin: 1917132.1743,
      xmax: 20037715.9809,
      ymax: 10107528.6612,
      spatialReference: { wkid: 102100, latestWkid: 3857 }
    });

    expect(rectangle?.west).toBeCloseTo(-180, 4);
    expect(rectangle?.east).toBeCloseTo(180, 4);
  });

  it("does not widen a geographic box that reaches a pole to every longitude", function () {
    const rectangle = esriExtentToRectangle({
      xmin: -30,
      ymin: 60,
      xmax: 40,
      ymax: 90,
      spatialReference: { wkid: 4269 }
    });

    expect(rectangle?.west).toBeCloseTo(-30, 6);
    expect(rectangle?.east).toBeCloseTo(40, 6);
    expect(rectangle?.north).toBeCloseTo(90, 6);
  });

  it("gives a box in degrees running past 180° every longitude", function () {
    // Alaska, with the Aleutians west of 180°.
    const rectangle = esriExtentToRectangle({
      xmin: 172.4,
      ymin: 51.2,
      xmax: 230,
      ymax: 71.4,
      spatialReference: { wkid: 4269 }
    });

    expect(rectangle?.west).toBe(-180);
    expect(rectangle?.east).toBe(180);
    expect(rectangle?.south).toBeCloseTo(51.2, 4);
    expect(rectangle?.north).toBeCloseTo(71.4, 4);
  });

  it("gives a WGS84 box across the 180° line every longitude, within the world's limits", function () {
    expect(
      esriExtentToRectangle({
        xmin: 170,
        ymin: -50,
        xmax: -170,
        ymax: -30,
        spatialReference: { wkid: 4326 }
      })
    ).toEqual({ west: -180, south: -50, east: 180, north: -30 });
    expect(
      esriExtentToRectangle({
        xmin: -200,
        ymin: -100,
        xmax: 200,
        ymax: 100,
        spatialReference: { wkid: 4326 }
      })
    ).toEqual({ west: -180, south: -90, east: 180, north: 90 });
  });

  it("only shifts a geographic box on another datum, however near the pole", function () {
    const rectangle = esriExtentToRectangle({
      xmin: -10,
      ymin: 80,
      xmax: 10,
      ymax: 90,
      spatialReference: { wkid: 4283 }
    });

    expect(rectangle?.west).toBeCloseTo(-10, 4);
    expect(rectangle?.east).toBeCloseTo(10, 4);
    expect(rectangle?.south).toBeCloseTo(80, 4);
    expect(rectangle?.north).toBeCloseTo(90, 4);
  });

  it("uses wkid when latestWkid is a code Terria has no definition for", function () {
    const rectangle = esriExtentToRectangle({
      xmin: 140,
      ymin: -38,
      xmax: 150,
      ymax: -28,
      spatialReference: { wkid: 4283, latestWkid: 999999 }
    });

    expect(rectangle?.west).toBeCloseTo(140, 6);
    expect(rectangle?.east).toBeCloseTo(150, 6);
  });

  it("covers the world for a Web Mercator box just under world-wide that runs past the edge", function () {
    const rectangle = esriExtentToRectangle({
      xmin: -20037400,
      ymin: -8000000,
      xmax: 20037600,
      ymax: 8000000,
      spatialReference: { wkid: 102100 }
    });

    expect(rectangle?.west).toBeCloseTo(-180, 2);
    expect(rectangle?.east).toBeCloseTo(180, 2);
  });

  it("gives nothing for an empty layer's extent, which ArcGIS gives as NaN", function () {
    const nan = "NaN" as unknown as number;
    expect(
      esriExtentToRectangle({
        xmin: nan,
        ymin: nan,
        xmax: nan,
        ymax: nan,
        spatialReference: { wkid: 4326 }
      })
    ).toBeUndefined();
  });

  it("gives nothing when the projection is unknown or unreadable", function () {
    const extent = { xmin: 0, ymin: 0, xmax: 1, ymax: 1 };

    expect(esriExtentToRectangle(extent)).toBeUndefined();
    expect(
      esriExtentToRectangle({ ...extent, spatialReference: { wkid: 1 } })
    ).toBeUndefined();
    expect(
      esriExtentToRectangle({
        ...extent,
        spatialReference: { wkt: "not a projection" }
      })
    ).toBeUndefined();
    expect(
      esriExtentToRectangle({
        xmin: 1023791.2043204177,
        ymin: 1852418.2998271778,
        xmax: 1043929.8445876744,
        ymax: 1872694.875986676,
        spatialReference: {
          wkt: ILLINOIS_EAST_WKT + " ".repeat(20000)
        }
      })
    ).toBeUndefined();
  });
});

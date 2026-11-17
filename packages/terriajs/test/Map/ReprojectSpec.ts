import { http, HttpResponse } from "msw";
import Proj4Definitions from "../../lib/Map/Vector/Proj4Definitions";
import Reproject from "../../lib/Map/Vector/Reproject";
import { worker } from "../mocks/browser";

describe("Reproject", function () {
  it("function crsStringToCode translates CRS strings to Proj4 codes", function () {
    expect(Reproject.crsStringToCode("EPSG:4326")).toEqual("EPSG:4326");
    expect(Reproject.crsStringToCode("EPSG:1234")).toEqual("EPSG:1234");
    expect(Reproject.crsStringToCode("urn:ogc:def:crs:EPSG:6.6:4326")).toEqual(
      "EPSG:4326"
    );
    expect(Reproject.crsStringToCode("urn:ogc:def:crs:EPSG:6.6:1241")).toEqual(
      "EPSG:1241"
    );
    expect(Reproject.crsStringToCode("urn:ogc:def:crs:EPSG::4326")).toEqual(
      "EPSG:4326"
    );
    expect(Reproject.crsStringToCode("urn:ogc:def:crs:EPSG::1241")).toEqual(
      "EPSG:1241"
    );
    expect(Reproject.crsStringToCode("CRS84")).toEqual("EPSG:4326");
  });

  it("function willNeedReprojecting predicts correctly if something needs reprojecting", function () {
    expect(Reproject.willNeedReprojecting("EPSG:4326")).toBe(false);
    expect(Reproject.willNeedReprojecting("CRS84")).toBe(true);
    expect(Reproject.willNeedReprojecting("EPSG:1234")).toBe(true);
  });

  it("function reprojectPoint reprojects a point from one CRS to another", function () {
    const result = Reproject.reprojectPoint(
      [319180, 6399862],
      "EPSG:3006",
      "EPSG:4326"
    );
    expect(result?.[0]).toBeCloseTo(11.965261850080005, 8);
    expect(result?.[1]).toBeCloseTo(57.70450563701629, 8);
  });

  describe("checkProjection", function () {
    const BASE = "http://example.com/proj4def/";

    afterEach(function () {
      delete Proj4Definitions["EPSG:999101"];
      delete Proj4Definitions["EPSG:999102"];
    });

    it("stores a definition the lookup answers with", async function () {
      worker.use(
        http.get(
          `${BASE}EPSG:999101`,
          () => new HttpResponse("+proj=utm +zone=32 +ellps=GRS80 +units=m")
        )
      );

      expect(await Reproject.checkProjection(BASE, "EPSG:999101")).toBe(true);
      expect(Proj4Definitions["EPSG:999101"]).toBe(
        "+proj=utm +zone=32 +ellps=GRS80 +units=m"
      );
    });

    it("doesn't store an answer that isn't a projection, such as an HTML page", async function () {
      worker.use(
        http.get(
          `${BASE}EPSG:999102`,
          () =>
            new HttpResponse(
              "<!DOCTYPE html><html><body>Not here</body></html>",
              {
                headers: { "Content-Type": "text/html" }
              }
            )
        )
      );

      expect(await Reproject.checkProjection(BASE, "EPSG:999102")).toBe(false);
      expect(Proj4Definitions["EPSG:999102"]).toBeUndefined();
    });
  });
});

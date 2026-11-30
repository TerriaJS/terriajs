import L from "leaflet";
import { http, HttpResponse } from "msw";
import Resource from "terriajs-cesium/Source/Core/Resource";
import ImageryProvider from "terriajs-cesium/Source/Scene/ImageryProvider";
import UrlTemplateImageryProvider from "terriajs-cesium/Source/Scene/UrlTemplateImageryProvider";
import ImageryProviderLeafletTileLayer from "../../../lib/Map/Leaflet/ImageryProviderLeafletTileLayer";
import Leaflet from "../../../lib/Models/Leaflet";
import { worker } from "../../mocks/browser";

const PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
  ),
  (c) => c.charCodeAt(0)
);

describe("ImageryProviderLeafletTileLayer", function () {
  it("sets the tile URL as the image src", async function () {
    worker.use(
      http.get(
        "https://tiles.example.com/*",
        () =>
          new HttpResponse(PNG, { headers: { "Content-Type": "image/png" } })
      )
    );
    const coords = Object.assign(L.point(1, 2), { z: 3 }) as L.Coords;
    const layer = new ImageryProviderLeafletTileLayer(
      {} as Leaflet,
      new UrlTemplateImageryProvider({
        url: new Resource({ url: "https://tiles.example.com/{z}/{x}/{y}.png" })
      })
    );

    const tile = await new Promise<HTMLImageElement>((resolve) => {
      const tile = layer.createTile(coords, () =>
        resolve(tile as HTMLImageElement)
      );
    });

    expect(tile.src).toBe("https://tiles.example.com/3/1/2.png");
  });

  it("uses 256px tiles for a 256px imagery provider", function () {
    const layer = new ImageryProviderLeafletTileLayer(
      {} as Leaflet,
      new UrlTemplateImageryProvider({
        url: new Resource({ url: "https://tiles.example.com/{z}/{x}/{y}.png" }),
        tileWidth: 256,
        tileHeight: 256
      })
    );
    expect(layer.options.tileSize).toBe(256);
  });

  it("uses the imagery provider's tileWidth/tileHeight instead of hardcoded 256", function () {
    const layer = new ImageryProviderLeafletTileLayer(
      {} as Leaflet,
      new UrlTemplateImageryProvider({
        url: new Resource({ url: "https://tiles.example.com/{z}/{x}/{y}.png" }),
        tileWidth: 512,
        tileHeight: 512
      })
    );
    expect(layer.options.tileSize).toBe(512);
  });

  it("builds tile URLs at the provider level equal to the leaflet zoom for 256px tiles", async function () {
    worker.use(
      http.get(
        "https://tiles.example.com/*",
        () =>
          new HttpResponse(PNG, { headers: { "Content-Type": "image/png" } })
      )
    );
    const coords = Object.assign(L.point(1, 2), { z: 3 }) as L.Coords;
    const layer = new ImageryProviderLeafletTileLayer(
      {} as Leaflet,
      new UrlTemplateImageryProvider({
        url: new Resource({ url: "https://tiles.example.com/{z}/{x}/{y}.png" }),
        tileWidth: 256,
        tileHeight: 256
      })
    );

    const tile = await new Promise<HTMLImageElement>((resolve) => {
      const tile = layer.createTile(coords, () =>
        resolve(tile as HTMLImageElement)
      );
    });

    expect(tile.src).toBe("https://tiles.example.com/3/1/2.png");
  });

  it("offsets the provider level by -1 when building tile URLs for 512px tiles", async function () {
    worker.use(
      http.get(
        "https://tiles.example.com/*",
        () =>
          new HttpResponse(PNG, { headers: { "Content-Type": "image/png" } })
      )
    );
    const coords = Object.assign(L.point(1, 2), { z: 3 }) as L.Coords;
    const layer = new ImageryProviderLeafletTileLayer(
      {} as Leaflet,
      new UrlTemplateImageryProvider({
        url: new Resource({ url: "https://tiles.example.com/{z}/{x}/{y}.png" }),
        tileWidth: 512,
        tileHeight: 512
      })
    );

    const tile = await new Promise<HTMLImageElement>((resolve) => {
      const tile = layer.createTile(coords, () =>
        resolve(tile as HTMLImageElement)
      );
    });

    expect(tile.src).toBe("https://tiles.example.com/2/1/2.png");
  });

  function providerWithTileSize(
    tileWidth: number,
    tileHeight: number = tileWidth
  ): ImageryProvider {
    return { tileWidth, tileHeight } as ImageryProvider;
  }

  function layerForTileSize(
    tileWidth: number,
    tileHeight: number = tileWidth
  ): ImageryProviderLeafletTileLayer {
    return new ImageryProviderLeafletTileLayer(
      {} as Leaflet,
      providerWithTileSize(tileWidth, tileHeight)
    );
  }

  it("falls back to 256px tiles and no zoom offset for zero, NaN or non-positive sizes", function () {
    for (const size of [0, -256, Number.NaN, Number.POSITIVE_INFINITY]) {
      const layer = layerForTileSize(size);
      expect(layer.options.tileSize).toBe(256);
      expect(layer.options.zoomOffset).toBe(0);
    }
  });

  it("uses a non-power-of-two tile size with no zoom offset, so tiles are not requested at a rounded z", async function () {
    worker.use(
      http.get(
        "https://tiles.example.com/*",
        () =>
          new HttpResponse(PNG, { headers: { "Content-Type": "image/png" } })
      )
    );
    const layer = new ImageryProviderLeafletTileLayer(
      {} as Leaflet,
      new UrlTemplateImageryProvider({
        url: new Resource({ url: "https://tiles.example.com/{z}/{x}/{y}.png" }),
        tileWidth: 384,
        tileHeight: 384
      })
    );
    expect(layer.options.tileSize).toBe(384);
    expect(layer.options.zoomOffset).toBe(0);

    const coords = Object.assign(L.point(1, 2), { z: 3 }) as L.Coords;
    const tile = await new Promise<HTMLImageElement>((resolve) => {
      const tile = layer.createTile(coords, () =>
        resolve(tile as HTMLImageElement)
      );
    });

    // A rounded log2(256/384) would have been -1 and requested z=2.
    expect(tile.src).toBe("https://tiles.example.com/3/1/2.png");
  });

  it("clamps the provider level to >= 0 for 512px tiles at Leaflet zoom 0", async function () {
    const layer = new ImageryProviderLeafletTileLayer(
      {} as Leaflet,
      new UrlTemplateImageryProvider({
        url: new Resource({ url: "https://tiles.example.com/{z}/{x}/{y}.png" }),
        tileWidth: 512,
        tileHeight: 512
      })
    );
    const coords = Object.assign(L.point(0, 0), { z: 0 }) as L.Coords;
    expect(layer.options.zoomOffset).toBe(-1);
    expect(layer._getLevelFromZ(coords)).toBe(0);

    const picked = await layer.getFeaturePickingCoords(
      { getZoom: () => 0 } as unknown as L.Map,
      0,
      0
    );
    expect(picked.level).toBe(0);
  });
});

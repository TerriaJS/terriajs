import L from "leaflet";
import GeographicTilingScheme from "terriajs-cesium/Source/Core/GeographicTilingScheme";
import ImageryProviderLeafletGridLayer, {
  ImageryProviderWithGridLayerSupport
} from "../../../lib/Map/Leaflet/ImageryProviderLeafletGridLayer";
import Leaflet from "../../../lib/Models/Leaflet";

describe("ImageryProviderLeafletGridLayer", function () {
  it("reports a failed tile to Leaflet instead of leaving the rejection unhandled", async function () {
    const failure = new Error("Level: 2 is below softMinimumLevel (=5)");
    const layer = new ImageryProviderLeafletGridLayer(
      {} as Leaflet,
      {
        tilingScheme: new GeographicTilingScheme(),
        requestImageForCanvas: () => Promise.reject(failure)
      } as unknown as ImageryProviderWithGridLayerSupport,
      {}
    );
    const coords = Object.assign(L.point(1, 2), { z: 3 }) as L.Coords;

    const error = await new Promise<Error | undefined>((resolve) => {
      layer.createTile(coords, (error) => resolve(error));
    });

    expect(error).toBe(failure);
  });
});

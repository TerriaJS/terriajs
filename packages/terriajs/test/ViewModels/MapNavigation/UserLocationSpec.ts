import i18next from "i18next";
import Rectangle from "terriajs-cesium/Source/Core/Rectangle";
import TerriaError from "../../../lib/Core/TerriaError";
import GeoJsonCatalogItem from "../../../lib/Models/Catalog/CatalogItems/GeoJsonCatalogItem";
import Terria from "../../../lib/Models/Terria";
import { UserLocation } from "../../../lib/ViewModels/MapNavigation/UserLocation";

const sydney = { coords: { longitude: 151.2, latitude: -33.9 } };

describe("UserLocation", function () {
  let terria: Terria;
  let userLocation: UserLocation;

  beforeEach(function () {
    terria = new Terria({ baseUrl: "./" });
    userLocation = new UserLocation(terria);
  });

  it("zooms the map to the user and marks where they are", function () {
    spyOn(navigator.geolocation, "getCurrentPosition").and.callFake((found) =>
      found(sydney as GeolocationPosition)
    );
    const zoomTo = spyOn(terria.currentViewer, "zoomTo");

    userLocation.locate();

    expect(zoomTo).toHaveBeenCalledWith(
      Rectangle.fromDegrees(151.2 - 0.1, -33.9 - 0.1, 151.2 + 0.1, -33.9 + 0.1)
    );
    const [marker] = terria.workbench.items;
    expect(marker instanceof GeoJsonCatalogItem && marker.name).toEqual(
      i18next.t(($) => $.location.myLocation)
    );
  });

  it("marks the user once, however often they're located", function () {
    spyOn(navigator.geolocation, "getCurrentPosition").and.callFake((found) =>
      found(sydney as GeolocationPosition)
    );

    userLocation.locate();
    userLocation.locate();

    expect(terria.workbench.items.length).toEqual(1);
  });

  it("tells the user why they couldn't be located", function () {
    spyOn(navigator.geolocation, "getCurrentPosition").and.callFake(
      (_found, failed) =>
        failed?.({
          code: 1,
          message: "",
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3
        })
    );
    const raiseErrorToUserAsToast = spyOn(terria, "raiseErrorToUserAsToast");

    userLocation.locate();

    const error = raiseErrorToUserAsToast.calls.mostRecent()
      .args[0] as TerriaError;
    expect(error.title).toEqual(
      i18next.t(($) => $.location.permissionDeniedTitle)
    );
    expect(error.message).toEqual(
      i18next.t(($) => $.location.permissionDenied)
    );
  });

  it("tells the user when their browser can't locate them", function () {
    // The DOM types say every browser has one
    spyOnProperty(navigator, "geolocation").and.returnValue(
      undefined as unknown as Geolocation
    );
    const raiseErrorToUserAsToast = spyOn(terria, "raiseErrorToUserAsToast");

    userLocation.locate();

    const error = raiseErrorToUserAsToast.calls.mostRecent()
      .args[0] as TerriaError;
    expect(error.message).toEqual(
      i18next.t(($) => $.location.browserCannotProvide)
    );
  });
});

import i18next from "i18next";
import { runInAction } from "mobx";
import createGuid from "terriajs-cesium/Source/Core/createGuid";
import Rectangle from "terriajs-cesium/Source/Core/Rectangle";
import URI from "urijs";
import TerriaError from "../../Core/TerriaError";
import GeoJsonCatalogItem from "../../Models/Catalog/CatalogItems/GeoJsonCatalogItem";
import CommonStrata from "../../Models/Definition/CommonStrata";
import createStratumInstance from "../../Models/Definition/createStratumInstance";
import Terria from "../../Models/Terria";
import StyleTraits from "../../Traits/TraitsClasses/StyleTraits";

/** Finds where the user is, zooms the map to it, and marks it on the map */
export class UserLocation {
  private readonly marker: GeoJsonCatalogItem;

  constructor(private readonly terria: Terria) {
    this.marker = new GeoJsonCatalogItem(createGuid(), terria);
    this.show = this.show.bind(this);
    this.fail = this.fail.bind(this);
  }

  locate(): void {
    if (!navigator.geolocation) {
      this.terria.raiseErrorToUserAsToast(
        new TerriaError({
          sender: this,
          title: i18next.t(($) => $.location.browserCannotProvideTitle),
          message: i18next.t(($) => $.location.browserCannotProvide)
        })
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(this.show, this.fail, {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 0
    });
  }

  private show(position: GeolocationPosition): void {
    const t = i18next.t.bind(i18next);
    const { longitude, latitude } = position.coords;

    this.terria.currentViewer.zoomTo(
      Rectangle.fromDegrees(
        longitude - 0.1,
        latitude - 0.1,
        longitude + 0.1,
        latitude + 0.1
      )
    );

    runInAction(() => {
      this.marker.setTrait(
        CommonStrata.user,
        "name",
        t(($) => $.location.myLocation)
      );
      this.marker.setTrait(CommonStrata.user, "geoJsonData", {
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [longitude, latitude]
        },
        properties: {
          title: t(($) => $.location.location),
          longitude: longitude,
          latitude: latitude
        }
      });
      // Need to specify rectangle for ideal zoom to work properly in 3D map.
      const closeUpRange = 0.002;
      this.marker.setTrait(
        CommonStrata.user,
        "rectangle",
        new Rectangle(
          longitude - closeUpRange,
          latitude - closeUpRange,
          longitude + closeUpRange,
          latitude + closeUpRange
        )
      );
      this.marker.setTrait(
        CommonStrata.user,
        "style",
        createStratumInstance(StyleTraits, {
          "marker-size": "25",
          "marker-color": "#08ABD5",
          stroke: "#ffffff",
          "stroke-width": 3
        })
      );
      this.marker.setTrait(CommonStrata.user, "disableDepthTest", true);

      this.terria.workbench.add(this.marker);
    });
  }

  private fail(err: GeolocationPositionError): void {
    const t = i18next.t.bind(i18next);
    let title = t(($) => $.location.errorGettingLocation);
    let message = err.message;
    if (message && message.indexOf("Only secure origins are allowed") === 0) {
      // This is actually the recommended way to check for this error.
      // https://developers.google.com/web/updates/2016/04/geolocation-on-secure-contexts-only
      const uri = new URI(window.location);
      const secureUrl = uri.protocol("https").toString();
      title = t(($) => $.location.originErrorTitle);
      message = t(($) => $.location.originError, { secureUrl: secureUrl });
    } else if (err.code === err.PERMISSION_DENIED) {
      title = t(($) => $.location.permissionDeniedTitle);
      message = t(($) => $.location.permissionDenied);
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      title = t(($) => $.location.positionUnavailableTitle);
      message = t(($) => $.location.positionUnavailable);
    } else if (err.code === err.TIMEOUT) {
      title = t(($) => $.location.timeoutTitle);
      message = t(($) => $.location.timeout);
    }
    this.terria.raiseErrorToUserAsToast(
      new TerriaError({
        sender: this,
        title,
        message,
        showDetails: false
      })
    );
  }
}

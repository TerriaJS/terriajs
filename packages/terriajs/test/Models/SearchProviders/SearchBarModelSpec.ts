import CommonStrata from "../../../lib/Models/Definition/CommonStrata";
import BingMapsSearchProvider from "../../../lib/Models/SearchProviders/BingMapsSearchProvider";
import NominatimSearchProvider from "../../../lib/Models/SearchProviders/NominatimSearchProvider";
import Terria from "../../../lib/Models/Terria";

describe("SearchBarModel", function () {
  it("lists the attributions its location search providers need", function () {
    const terria = new Terria();
    const nominatim = new NominatimSearchProvider("nominatim", terria);
    const bing = new BingMapsSearchProvider("bing", terria);
    bing.setTrait(CommonStrata.user, "attributions", ["", "© Bing"]);

    terria.searchBarModel.addSearchProvider(nominatim);
    terria.searchBarModel.addSearchProvider(bing);

    expect(terria.searchBarModel.attributions).toEqual([
      ...nominatim.attributions,
      "© Bing"
    ]);
  });
});

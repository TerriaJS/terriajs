import { makeObservable, runInAction } from "mobx";
import LocationSearchProviderMixin from "../../ModelMixins/SearchProviders/LocationSearchProviderMixin";
import CommonStrata from "../../Models/Definition/CommonStrata";
import CreateModel from "../../Models/Definition/CreateModel";
import type { ModelConstructorParameters } from "../../Models/Definition/Model";
import SearchResult from "../../Models/SearchProviders/SearchResult";
import type SearchProviderResult from "../../Models/SearchProviders/SearchProviderResults";
import type Terria from "../../Models/Terria";
import LocationSearchProviderTraits from "../../Traits/SearchProviders/LocationSearchProviderTraits";

type Place = { name: string; longitude: number; latitude: number };

/**
 * A location search provider finding places in a list, as a geocoder would
 * on a server, recording the places chosen
 */
// eslint-disable-next-line no-restricted-syntax -- a search provider is a model, made the way every model is
class PlacesSearchProvider extends LocationSearchProviderMixin(
  CreateModel(LocationSearchProviderTraits)
) {
  static readonly type = "test-places-search-provider";
  places: readonly Place[] = [];
  /** What it answers with instead of places, as a failing server would */
  failure: string | undefined;
  readonly chosen: string[] = [];

  constructor(...args: ModelConstructorParameters) {
    super(...args);
    makeObservable(this);
  }

  get type(): string {
    return PlacesSearchProvider.type;
  }

  protected logEvent(): void {}

  protected doSearch(
    searchText: string,
    results: SearchProviderResult
  ): Promise<void> {
    runInAction(() => {
      if (this.failure) {
        results.message = { content: this.failure };
        return;
      }
      results.results = this.places
        .filter((place) =>
          place.name.toLowerCase().includes(searchText.toLowerCase())
        )
        .map(
          (place) =>
            new SearchResult({
              name: place.name,
              location: {
                longitude: place.longitude,
                latitude: place.latitude
              },
              clickAction: () => this.chosen.push(place.name)
            })
        );
    });
    return Promise.resolve();
  }
}

/**
 * Adds a provider searching `places`, as you type unless `autocomplete` is
 * off, or answering with the message `failure` instead
 */
export const addPlacesSearch = (
  terria: Terria,
  name: string,
  places: readonly Place[],
  {
    autocomplete = true,
    failure
  }: { autocomplete?: boolean; failure?: string } = {}
): PlacesSearchProvider => {
  const provider = new PlacesSearchProvider(`places-${name}`, terria);
  runInAction(() => {
    provider.setTrait(CommonStrata.user, "name", name);
    provider.setTrait(CommonStrata.user, "minCharacters", 1);
    provider.setTrait(CommonStrata.user, "autocompleteEnabled", autocomplete);
  });
  provider.places = places;
  provider.failure = failure;
  terria.searchBarModel.addSearchProvider(provider);
  return provider;
};

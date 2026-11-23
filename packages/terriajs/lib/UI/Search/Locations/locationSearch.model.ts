import i18next from "i18next";
import { action } from "mobx";
import { applyTranslationIfExists } from "../../../Language/languageHelpers";
import { addMarker, removeMarker } from "../../../Models/LocationMarkerUtils";
import type SearchResult from "../../../Models/SearchProviders/SearchResult";
import type ViewState from "../../../ReactViewModels/ViewState";

/** The search box's placeholder, from the map's config, in the user's language */
export const locationSearchPlaceholder = (viewState: ViewState): string =>
  applyTranslationIfExists(
    viewState.terria.searchBarModel.config.placeholder,
    i18next
  );

/**
 * Sets the locations to search for. The results show while there's text, and
 * with none, they and the last result's marker go
 */
export const setLocationSearchText = action(
  (viewState: ViewState, text: string): void => {
    viewState.searchState.locationSearchText = text;
    viewState.searchState.showLocationSearchResults = text.length > 0;
    if (text.length === 0) {
      removeMarker(viewState.terria);
    }
  }
);

/** A location search provider's results, under its name */
export type LocationSearchSection = {
  id: string;
  name: string;
  /** Searching, or about to once the user stops typing */
  isSearching: boolean;
  /** Searches only when asked, and hasn't been for what's typed */
  awaitsSearch: boolean;
  /** Why there are no results yet, such as too few characters typed */
  message: string | undefined;
  results: readonly SearchResult[];
  /** How many to show before the user asks for the rest */
  listLength: number;
};

// The results inside the map's search area, if its config limits one
const withinSearchArea = (
  viewState: ViewState,
  results: readonly SearchResult[]
): readonly SearchResult[] => {
  const area = viewState.terria.searchBarModel.config.boundingBoxLimit;
  if (!area) {
    return results;
  }
  return results.filter(
    ({ location }) =>
      location !== undefined &&
      location.longitude > area.west &&
      location.longitude < area.east &&
      location.latitude > area.south &&
      location.latitude < area.north
  );
};

const sectionId = (
  provider: ViewState["searchState"]["locationSearchProviders"][number]
): string => provider.uniqueId ?? provider.name;

/** Each location search provider's results, in the map's order */
export const locationSearchSections = (
  viewState: ViewState
): LocationSearchSection[] =>
  viewState.searchState.locationSearchProviders.map((provider) => {
    const { searchResult } = provider;
    // How a provider that searches only when asked says it hasn't been. Not
    // every provider clears the message once it has
    const awaitsSearch =
      searchResult.message?.content ===
        "translate#viewModels.enterToStartSearch" &&
      searchResult.results.length === 0 &&
      !searchResult.isSearching;
    return {
      id: sectionId(provider),
      name: applyTranslationIfExists(provider.name, i18next),
      isSearching:
        searchResult.isSearching || searchResult.isWaitingToStartSearch,
      awaitsSearch,
      message:
        awaitsSearch || !searchResult.message
          ? undefined
          : applyTranslationIfExists(
              searchResult.message.content,
              i18next,
              searchResult.message.params
            ),
      results: withinSearchArea(viewState, searchResult.results),
      listLength: provider.recommendedListLength ?? 5
    };
  });

/**
 * Goes to the place chosen: marks it, flies the map there, as the provider
 * does, and puts the results away
 */
export const chooseLocation = action(
  (viewState: ViewState, result: SearchResult): void => {
    if (!result.location) {
      return;
    }
    addMarker(viewState.terria, {
      name: result.name,
      location: result.location
    });
    result.clickAction?.();
    viewState.searchState.showLocationSearchResults = false;
  }
);

/** Searches with one provider only, for what's typed */
export const searchLocationsWith = (
  viewState: ViewState,
  sectionIdToSearch: string
): void => {
  const { searchState } = viewState;
  void searchState.locationSearchProviders
    .find((provider) => sectionId(provider) === sectionIdToSearch)
    ?.search(searchState.locationSearchText, true);
};

// A part of what's said, without the full stop it may end with: the parts
// are joined into sentences
const sentence = (text: string): string => text.trim().replace(/\.$/, "");

/**
 * What to tell a screen reader of the results once every provider has
 * searched, in the list's order: how many places each found, by its name
 * where there's more than one; asking for Enter for each that searches only
 * then; and what a provider says instead of finding any. "No results" only
 * where none found any and none is waiting for Enter. Nothing before
 * anything's typed, or while any is still searching
 */
export const locationSearchAnnouncement = (
  viewState: ViewState
): string | undefined => {
  const sections = locationSearchSections(viewState);
  if (
    viewState.searchState.locationSearchText === "" ||
    sections.some((section) => section.isSearching)
  ) {
    return undefined;
  }
  const named = sections.length > 1;
  const parts = sections.flatMap((section) => {
    if (section.awaitsSearch) {
      return [
        i18next.t(($) => $.search.pressEnterToSearch, { name: section.name })
      ];
    }
    const count = section.results.length;
    if (count > 0) {
      return [
        named
          ? i18next.t(($) => $.search.providerResultsFound, {
              name: section.name,
              count
            })
          : i18next.t(($) => $.search.resultsFound, { count })
      ];
    }
    return section.message ? [section.message] : [];
  });
  if (parts.length === 0) {
    return i18next.t(($) => $.search.noResultsFound);
  }
  return `${parts.map(sentence).join(". ")}.`;
};

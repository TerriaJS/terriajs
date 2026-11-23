import { ListBox, Spinner } from "@terria/design-system";
import { ChevronDownIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useState, type ReactElement } from "react";
import type { Key } from "react-aria-components";
import { VisuallyHidden } from "react-aria";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import type ViewState from "../../../ReactViewModels/ViewState";
import {
  chooseLocation,
  locationSearchSections,
  searchLocationsWith
} from "./locationSearch.model";
import "./LocationSearchResults.css";

type LocationSearchGroups = {
  /** The providers whose every result shows */
  expanded: ReadonlySet<string>;
  /** The providers whose results are put away */
  collapsed: ReadonlySet<string>;
  /** Does what a provider's name, "Search in" or "View more" option does */
  select: (key: Key | null) => void;
};

type LocationSearchResultsProps = {
  groups: LocationSearchGroups;
  className?: string;
};

// What a provider's option, other than its places, does
type GroupOption = "group" | "search" | "more";
const optionKey = (sectionId: string, option: GroupOption): string =>
  `${sectionId}:${option}`;

// Adds the id to the set, or takes it out if it's there
const toggled =
  (id: string) =>
  (ids: ReadonlySet<string>): ReadonlySet<string> => {
    const next = new Set(ids);
    if (!next.delete(id)) next.add(id);
    return next;
  };

/**
 * Which providers' results are expanded or collapsed, kept by whatever holds
 * the results: a combobox renders them twice, and each copy would keep its
 * own. Its options other than places are selected rather than acted on, as a
 * combobox closes on any action. A new search shows every provider's results
 * again
 */
const useLocationSearchGroups = (
  viewState: ViewState
): LocationSearchGroups => {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const text = viewState.searchState.locationSearchText;
  const [searchedFor, setSearchedFor] = useState(text);
  if (searchedFor !== text) {
    setSearchedFor(text);
    setExpanded(new Set());
    setCollapsed(new Set());
  }
  const select = (key: Key | null): void => {
    const [sectionId, option] = String(key).split(/:(?=[^:]*$)/);
    if (option === "group") {
      setCollapsed(toggled(sectionId));
    } else if (option === "more") {
      setExpanded(toggled(sectionId));
    } else if (option === "search") {
      searchLocationsWith(viewState, sectionId);
    }
  };
  return { expanded, collapsed, select };
};

/**
 * The places each location search provider found, under its name: the first
 * few, and the rest when asked. Choosing one goes there; choosing a name
 * collapses its places, or expands them again
 */
const LocationSearchResults = observer(
  ({ groups, className }: LocationSearchResultsProps): ReactElement => {
    const viewState = useViewState();
    const { t } = useTranslation();

    return (
      <ListBox
        aria-label={t(($) => $.search.resultsLabel)}
        className={clsx("tjs-location-search-results", className)}
      >
        {/* None while there's nothing to search for, so it stays closed */}
        {(viewState.searchState.locationSearchText
          ? locationSearchSections(viewState)
          : []
        ).map((section) => {
          const isExpanded = groups.expanded.has(section.id);
          const isCollapsed = groups.collapsed.has(section.id);
          const shown = isExpanded
            ? section.results
            : section.results.slice(0, section.listLength);
          return (
            <ListBox.Section
              key={section.id}
              id={section.id}
              aria-label={section.name}
            >
              {/* An option rather than a header, so the arrow keys reach it */}
              <ListBox.Item
                id={optionKey(section.id, "group")}
                textValue={section.name}
                className="tjs-location-search-results__group tds-body-xs tds-row tds-flex-gap-xs tds-items-center"
                data-collapsed={isCollapsed || undefined}
              >
                <ChevronDownIcon size={12} aria-hidden />
                <span>
                  {section.isSearching || section.awaitsSearch
                    ? section.name
                    : `${section.name} (${section.results.length})`}
                </span>
                {section.isSearching && (
                  <Spinner
                    size="sm"
                    aria-label={t(($) => $.loader.loadingMessage)}
                  />
                )}
                {/* Its state, said as a disclosure's would be */}
                <VisuallyHidden>
                  {isCollapsed
                    ? t(($) => $.search.groupCollapsed)
                    : t(($) => $.search.groupExpanded)}
                </VisuallyHidden>
              </ListBox.Item>
              {!isCollapsed && section.awaitsSearch && (
                <ListBox.Item id={optionKey(section.id, "search")}>
                  {t(($) => $.search.searchIn, {
                    name: section.name,
                    searchText: viewState.searchState.locationSearchText
                  })}
                </ListBox.Item>
              )}
              {!isCollapsed && section.message && (
                <ListBox.Item id={`${section.id}:message`} isDisabled>
                  {section.message}
                </ListBox.Item>
              )}
              {!isCollapsed &&
                shown.map((result, index) => (
                  <ListBox.Item
                    key={`${section.id}:${index}`}
                    id={`${section.id}:${index}`}
                    textValue={result.name}
                    onAction={() => chooseLocation(viewState, result)}
                  >
                    {result.name}
                  </ListBox.Item>
                ))}
              {!isCollapsed && section.results.length > section.listLength && (
                <ListBox.Item id={optionKey(section.id, "more")}>
                  {isExpanded
                    ? t(($) => $.search.viewLess, { name: section.name })
                    : t(($) => $.search.viewMore, { name: section.name })}
                </ListBox.Item>
              )}
            </ListBox.Section>
          );
        })}
      </ListBox>
    );
  }
);

export { LocationSearchResults, useLocationSearchGroups };
export type { LocationSearchGroups, LocationSearchResultsProps };

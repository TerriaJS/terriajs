import { CloseButton, InputGroup, Kbd, Popover } from "@terria/design-system";
import { SearchIcon } from "@terria/design-system-icons";
import { announce } from "@react-aria/live-announcer";
import { isMac } from "@react-aria/utils";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import {
  useContext,
  useEffect,
  useRef,
  type KeyboardEvent,
  type ReactElement,
  type RefObject
} from "react";
import {
  ButtonContext,
  ComboBox,
  ComboBoxStateContext
} from "react-aria-components";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import {
  locationSearchAnnouncement,
  locationSearchPlaceholder,
  setLocationSearchText
} from "./locationSearch.model";
import {
  LocationSearchResults,
  useLocationSearchGroups,
  type LocationSearchGroups
} from "./LocationSearchResults";
import "./LocationSearchBox.css";

type LocationSearchBoxProps = {
  className?: string;
};

type LocationSearchFieldProps = {
  placeholder: string;
  inputRef: RefObject<HTMLInputElement>;
  onMac: boolean;
  groups: LocationSearchGroups;
};

// The field the combobox's state drives. Enter with no result highlighted
// searches, where the combobox would only close; Escape puts the results
// away, and once they are, clears the search
const LocationSearchField = observer(
  ({
    placeholder,
    inputRef,
    onMac,
    groups
  }: LocationSearchFieldProps): ReactElement => {
    const viewState = useViewState();
    const { t } = useTranslation();
    const state = useContext(ComboBoxStateContext);
    const fieldRef = useRef<HTMLDivElement>(null);
    const text = viewState.searchState.locationSearchText;

    // Captured, so it comes before the combobox's own keys
    const onKeyDownCapture = (event: KeyboardEvent): void => {
      if (!state) {
        return;
      }
      const highlighted = state.selectionManager.focusedKey !== null;
      if (event.key === "Enter" && !(state.isOpen && highlighted)) {
        event.preventDefault();
        event.stopPropagation();
        viewState.searchState.searchLocations();
        state.open(null, "manual");
      } else if (event.key === "Escape") {
        // The browser would clear a search field on the first
        event.preventDefault();
        if (!state.isOpen && text !== "") {
          event.stopPropagation();
          setLocationSearchText(viewState, "");
        }
      }
    };

    return (
      <>
        <div onKeyDownCapture={onKeyDownCapture}>
          <InputGroup ref={fieldRef} fullWidth>
            <InputGroup.Prefix>
              <SearchIcon aria-hidden />
            </InputGroup.Prefix>
            <InputGroup.Input
              ref={inputRef}
              type="search"
              placeholder={placeholder}
              // Enter searches: a phone's keyboard labels it so
              enterKeyHint="search"
              aria-keyshortcuts={onMac ? "Meta+/" : "Control+/"}
            />
            {text === "" ? (
              // The shortcut that comes here, while it's empty; in the field,
              // it's no use
              <InputGroup.Suffix className="tjs-location-search-box__shortcut">
                <Kbd>
                  <Kbd.Abbr keyValue={onMac ? "command" : "ctrl"} />
                  <Kbd.Content>/</Kbd.Content>
                </Kbd>
              </InputGroup.Suffix>
            ) : (
              // Its own button, not the combobox's, which opens the results
              <InputGroup.Suffix>
                <ButtonContext.Provider value={null}>
                  <CloseButton
                    aria-label={t(($) => $.search.clear)}
                    excludeFromTabOrder
                    onPress={() => {
                      setLocationSearchText(viewState, "");
                      inputRef.current?.focus();
                    }}
                  />
                </ButtonContext.Provider>
              </InputGroup.Suffix>
            )}
          </InputGroup>
        </div>
        {/* Under the field, as wide as it */}
        <Popover.Content
          triggerRef={fieldRef}
          placement="bottom start"
          className="tjs-location-search-box__results"
        >
          {/* Padded, so a highlighted result's focus ring isn't cut off */}
          <div className="tds-p-xs">
            <LocationSearchResults groups={groups} />
          </div>
        </Popover.Content>
      </>
    );
  }
);

/**
 * Searches for places: a combobox, its results in a popover under the field
 * while there's text. Providers that can search as the user types, and the
 * rest on Enter. Typing stays in the field: the arrow keys highlight a
 * result, and Enter chooses it, or searches when none is highlighted. React
 * Aria opens and closes the results: on focus or typing, and on Escape, Tab,
 * a click elsewhere or a choice; Escape again clears the search. ⌘/, or
 * Ctrl+/ off a Mac, comes to it from anywhere but another field being typed
 * in, its hint showing while it's empty and focus is elsewhere
 */
const LocationSearchBox = observer(
  ({ className }: LocationSearchBoxProps): ReactElement => {
    const viewState = useViewState();
    const placeholder = locationSearchPlaceholder(viewState);
    const inputRef = useRef<HTMLInputElement>(null);
    const onMac = isMac();
    const groups = useLocationSearchGroups(viewState);

    // A screen reader is told what was found, as the providers finish
    const announcement = locationSearchAnnouncement(viewState);
    useEffect(() => {
      if (announcement) {
        announce(announcement, "polite");
      }
    }, [announcement]);

    useEffect(() => {
      const onKeyDown = (event: globalThis.KeyboardEvent): void => {
        const modifier = onMac ? event.metaKey : event.ctrlKey;
        // Another field being typed in keeps it, for its own use
        const target = event.target as HTMLElement;
        const typingElsewhere =
          target !== inputRef.current &&
          (target.isContentEditable || target.matches("input, textarea"));
        // The character, as some layouts need Shift to type it
        if (
          modifier &&
          !event.altKey &&
          event.key === "/" &&
          !typingElsewhere
        ) {
          // Before anything else the page or browser does with it
          event.preventDefault();
          inputRef.current?.focus();
        }
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }, [onMac]);

    return (
      <div
        // A landmark, so a screen reader can go straight to it
        role="search"
        aria-label={placeholder}
        className={clsx("tjs-location-search-box", className)}
      >
        <ComboBox
          aria-label={placeholder}
          inputValue={viewState.searchState.locationSearchText}
          onInputChange={(text) => setLocationSearchText(viewState, text)}
          // Its results are places to go to, not values to pick: the text
          // stays what was typed, and every result shows
          allowsCustomValue
          selectedKey={null}
          defaultFilter={() => true}
          menuTrigger="focus"
          onSelectionChange={groups.select}
        >
          <LocationSearchField
            placeholder={placeholder}
            inputRef={inputRef}
            onMac={onMac}
            groups={groups}
          />
        </ComboBox>
      </div>
    );
  }
);

export { LocationSearchBox };
export type { LocationSearchBoxProps };

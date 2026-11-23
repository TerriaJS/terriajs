import { isMac } from "@react-aria/utils";
import { runInAction } from "mobx";
import { clearAnnouncer } from "@react-aria/live-announcer";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import CzmlCatalogItem from "../../../../Models/Catalog/CatalogItems/CzmlCatalogItem";
import { ConfigStrata } from "../../../../Models/Config/TerriaConfig";
import { MARKER_UNIQUE_ID } from "../../../../Models/LocationMarkerUtils";
import { DEFAULT_SEARCH_BAR_CONFIG } from "../../../../Models/SearchProviders/SearchBarModel";
import { addPlacesSearch } from "../../../test/placesSearchProvider";
import { renderWithTerria } from "../../../test/renderWithTerria";
import { LocationSearchBox } from "../LocationSearchBox";

// Narrower than the page, as in the app: one as wide as the page leaves its
// results nowhere to fit, and the page scrolls, closing them
const SearchBox = () => (
  <div style={{ inlineSize: 600 }}>
    <LocationSearchBox />
  </div>
);

describe("LocationSearchBox", () => {
  it("searches for the locations typed, when asked", async () => {
    const { viewState, screen } = await renderWithTerria(<SearchBox />);
    const search = vi
      .spyOn(viewState.searchState, "searchLocations")
      .mockImplementation(() => undefined);
    const box = screen.getByRole("combobox", {
      name: "Search for locations"
    });

    await userEvent.type(box, "Sydney");
    expect(viewState.searchState.locationSearchText).toBe("Sydney");
    expect(viewState.searchState.showLocationSearchResults).toBe(true);

    await userEvent.keyboard("{Enter}");
    expect(search).toHaveBeenCalledOnce();
  });

  it("goes to the search box on ⌘/, or Ctrl+/ off a Mac, from anywhere", async () => {
    const { screen } = await renderWithTerria(
      <>
        <button>Elsewhere</button>
        <SearchBox />
      </>
    );
    const box = screen.getByRole("combobox", { name: "Search for locations" });
    const modifier = isMac() ? "Meta" : "Control";
    await expect
      .element(box)
      .toHaveAttribute("aria-keyshortcuts", `${modifier}+/`);
    (screen.getByText("Elsewhere").element() as HTMLElement).focus();

    await userEvent.keyboard(`{${modifier}>}/{/${modifier}}`);

    await expect.element(box).toHaveFocus();
    // Going there, not typing there
    await expect.element(box).toHaveValue("");
  });

  it("leaves ⌘/, or Ctrl+/ off a Mac, to another field being typed in", async () => {
    const { screen } = await renderWithTerria(
      <>
        <textarea aria-label="Notes" />
        <SearchBox />
      </>
    );
    const notes = screen.getByRole("textbox", { name: "Notes" });
    const modifier = isMac() ? "Meta" : "Control";
    (notes.element() as HTMLElement).focus();

    await userEvent.keyboard(`{${modifier}>}/{/${modifier}}`);

    await expect.element(notes).toHaveFocus();
  });

  it("shows its shortcut while it's empty, the clear button taking its place", async () => {
    const { screen } = await renderWithTerria(<SearchBox />);
    const box = screen.getByRole("combobox", { name: "Search for locations" });
    const shortcut = screen.getByTitle(isMac() ? "Command" : "Control");
    await expect.element(shortcut).toBeVisible();

    await userEvent.type(box, "syd");

    await expect.element(shortcut).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Clear search" }))
      .toBeVisible();
  });

  it("keeps its shortcut hidden while a result is highlighted, the box still focused", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
      addPlacesSearch(terria, "Gazetteer", PLACES)
    );
    const box = screen.getByRole("combobox", { name: "Search for locations" });
    const shortcut = screen.getByTitle(isMac() ? "Command" : "Control");
    await userEvent.type(box, "syd");
    await userEvent.keyboard("{Enter}");
    await expect
      .element(screen.getByRole("option", { name: "Sydney NSW" }))
      .toBeVisible();

    await userEvent.keyboard("{ArrowDown}{ArrowDown}");

    await expect.element(box).toHaveAttribute("aria-activedescendant");
    await expect.element(box).toHaveFocus();
    await expect.element(shortcut).not.toBeInTheDocument();
  });

  it("is a search landmark, its Enter key labelled for searching", async () => {
    const { screen } = await renderWithTerria(<SearchBox />);

    const search = screen.getByRole("search", {
      name: "Search for locations"
    });
    const box = search.getByRole("combobox", {
      name: "Search for locations"
    });
    await expect.element(box).toHaveAttribute("enterkeyhint", "search");
  });

  describe("telling a screen reader what it found", () => {
    const announced = () =>
      document.querySelector("[data-live-announcer]")?.textContent ?? "";
    // One region for the page: what an earlier test said isn't heard here
    beforeEach(() => clearAnnouncer("polite"));

    const search = async (
      screen: Awaited<ReturnType<typeof renderWithTerria>>["screen"],
      text: string
    ) => {
      const box = screen.getByRole("combobox", {
        name: "Search for locations"
      });
      await userEvent.clear(box);
      await userEvent.type(box, text);
    };

    it("says how many places one provider found, or that it found none", async () => {
      const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
        addPlacesSearch(terria, "Gazetteer", PLACES)
      );

      await search(screen, "syd");
      await userEvent.keyboard("{Enter}");
      await expect.poll(announced).toContain("2 results");
      expect(announced()).not.toContain("Gazetteer:");

      clearAnnouncer("polite");
      await search(screen, "zzz");
      await userEvent.keyboard("{Enter}");
      await expect.poll(announced).toContain("No results");
    });

    it("says how many each provider found, once they all have", async () => {
      const { screen } = await renderWithTerria(<SearchBox />, (terria) => {
        addPlacesSearch(terria, "Gazetteer", PLACES);
        addPlacesSearch(terria, "Atlas", PLACES.slice(0, 1));
      });

      await search(screen, "syd");
      await userEvent.keyboard("{Enter}");

      await expect.poll(announced).toContain("Gazetteer: 2 results");
      expect(announced()).toContain("Atlas: 1 result");
    });

    it("asks for Enter where a provider searches only then, beside what others found", async () => {
      const { screen } = await renderWithTerria(<SearchBox />, (terria) => {
        addPlacesSearch(terria, "Gazetteer", PLACES);
        addPlacesSearch(terria, "Street map", PLACES, {
          autocomplete: false
        });
      });

      await search(screen, "syd");

      // After the other's wait for typing to stop
      await expect
        .poll(announced, { timeout: 3000 })
        .toContain("Gazetteer: 2 results");
      expect(announced()).toContain("Press Enter to search Street map");
    });

    it("asks for Enter where providers search only then, finding nothing yet", async () => {
      const { screen } = await renderWithTerria(<SearchBox />, (terria) => {
        addPlacesSearch(terria, "Gazetteer", PLACES);
        addPlacesSearch(terria, "Street map", PLACES, {
          autocomplete: false
        });
      });

      await search(screen, "zzz");

      await expect
        .poll(announced, { timeout: 3000 })
        .toContain("Press Enter to search Street map");
      expect(announced()).not.toContain("No results");
    });

    it("asks for Enter when every provider searches only then", async () => {
      const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
        addPlacesSearch(terria, "Street map", PLACES, { autocomplete: false })
      );

      await search(screen, "syd");

      await expect
        .poll(announced)
        .toContain("Press Enter to search Street map");
    });

    it("passes on what a provider says instead of finding places", async () => {
      const { screen } = await renderWithTerria(<SearchBox />, (terria) => {
        addPlacesSearch(terria, "Gazetteer", PLACES);
        addPlacesSearch(terria, "Atlas", PLACES, {
          failure: "The atlas is unavailable"
        });
      });

      await search(screen, "syd");
      await userEvent.keyboard("{Enter}");

      await expect.poll(announced).toContain("Gazetteer: 2 results");
      expect(announced()).toContain("The atlas is unavailable");
      expect(announced()).not.toContain("No results");
    });
  });

  it("hides the results when it's cleared", async () => {
    const { viewState, screen } = await renderWithTerria(<SearchBox />);
    const box = screen.getByRole("combobox", {
      name: "Search for locations"
    });
    await userEvent.type(box, "Sydney");

    await userEvent.clear(box);

    expect(viewState.searchState.locationSearchText).toBe("");
    expect(viewState.searchState.showLocationSearchResults).toBe(false);
  });

  it("shows each provider's results, under its name, as the user types", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
      addPlacesSearch(terria, "Gazetteer", PLACES)
    );

    await userEvent.type(
      screen.getByRole("combobox", { name: "Search for locations" }),
      "syd"
    );

    // After the provider's wait for typing to stop
    await expect
      .element(screen.getByRole("option", { name: "Sydney NSW" }), {
        timeout: 3000
      })
      .toBeVisible();
    await expect.element(screen.getByText("Gazetteer (2)")).toBeVisible();
  });

  it("shows the results in a popover, over what's below", async () => {
    const { screen } = await renderWithTerria(
      // In a panel, clear of the window's edge as the side panel is
      <div style={{ inlineSize: 300, margin: 24, overflow: "hidden" }}>
        <LocationSearchBox />
      </div>,
      (terria) => addPlacesSearch(terria, "Gazetteer", PLACES)
    );
    const searchBox = screen.getByRole("combobox", {
      name: "Search for locations"
    });

    await userEvent.type(searchBox, "syd");

    const results = screen.getByRole("listbox", { name: "Search Results" });
    await expect.element(results, { timeout: 3000 }).toBeVisible();
    // Out of the panel's flow, so it's neither clipped nor pushes it down
    expect(screen.container.contains(results.element())).toBe(false);
  });

  it("names every option as plain text, as type-to-select needs", async () => {
    const warn = vi.spyOn(console, "warn");
    const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
      addPlacesSearch(terria, "Gazetteer", PLACES)
    );

    await userEvent.type(
      screen.getByRole("combobox", { name: "Search for locations" }),
      "syd"
    );
    await userEvent.keyboard("{Enter}");
    await expect
      .element(screen.getByRole("option", { name: "Sydney NSW" }))
      .toBeVisible();

    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("textValue"));
  });

  it("offers to search where a provider searches only when asked, and searches on Enter", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
      addPlacesSearch(terria, "Street map", PLACES, { autocomplete: false })
    );
    const box = screen.getByRole("combobox", { name: "Search for locations" });

    await userEvent.type(box, "syd");
    await expect
      .element(
        screen.getByRole("option", { name: "Search 'syd' in Street map" })
      )
      .toBeVisible();
    // Not searched yet, so no count
    await expect
      .element(
        screen.getByRole("option", {
          name: "Street map expanded",
          exact: true
        })
      )
      .toBeVisible();

    await userEvent.keyboard("{Enter}");
    await expect
      .element(screen.getByRole("option", { name: "Sydney NSW" }))
      .toBeVisible();
  });

  it("searches just the provider whose search option is chosen", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) => {
      addPlacesSearch(terria, "Street map", PLACES, { autocomplete: false });
      addPlacesSearch(terria, "Atlas", PLACES, { autocomplete: false });
    });
    await userEvent.type(
      screen.getByRole("combobox", { name: "Search for locations" }),
      "syd"
    );

    // The first provider's group, then its search
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    await expect
      .element(screen.getByRole("option", { name: "Street map (2) expanded" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("option", { name: "Search 'syd' in Atlas" }))
      .toBeVisible();
  });

  it("flies to and marks the place chosen, and hides the results", async () => {
    let provider: ReturnType<typeof addPlacesSearch> | undefined;
    const { viewState, screen } = await renderWithTerria(
      <SearchBox />,
      (terria) => {
        provider = addPlacesSearch(terria, "Gazetteer", PLACES);
      }
    );
    await userEvent.type(
      screen.getByRole("combobox", { name: "Search for locations" }),
      "syd"
    );
    await userEvent.keyboard("{Enter}");

    await userEvent.click(screen.getByRole("option", { name: "Sydney NSW" }));

    expect(provider?.chosen).toEqual(["Sydney NSW"]);
    expect(viewState.searchState.showLocationSearchResults).toBe(false);
    expect(
      viewState.terria.getModelById(CzmlCatalogItem, MARKER_UNIQUE_ID)
    ).toBeDefined();
  });

  it("chooses a highlighted place on Enter, without searching again", async () => {
    let provider: ReturnType<typeof addPlacesSearch> | undefined;
    const { viewState, screen } = await renderWithTerria(
      <SearchBox />,
      (terria) => {
        provider = addPlacesSearch(terria, "Gazetteer", PLACES);
      }
    );
    const search = vi.spyOn(viewState.searchState, "searchLocations");
    const box = screen.getByRole("combobox", { name: "Search for locations" });
    await userEvent.type(box, "syd");
    await userEvent.keyboard("{Enter}");
    await expect
      .element(screen.getByRole("option", { name: "Sydney NSW" }))
      .toBeVisible();

    // Past the provider's group, to its first place, typing still in the box
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect.element(box).toHaveFocus();
    await userEvent.keyboard("{Enter}");

    expect(provider?.chosen).toEqual(["Sydney NSW"]);
    expect(search).toHaveBeenCalledOnce();
  });

  it("shows the search box focused again once a place is chosen", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
      addPlacesSearch(terria, "Gazetteer", PLACES)
    );
    const box = screen.getByRole("combobox", { name: "Search for locations" });
    const field = () => box.element().closest("[data-tds='input-group']")!;
    await userEvent.type(box, "syd");
    await userEvent.keyboard("{Enter}");
    const sydney = screen.getByRole("option", { name: "Sydney NSW" });
    await expect.element(sydney).toBeVisible();

    // From the keyboard
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await expect.element(sydney).not.toBeInTheDocument();
    await expect.element(box).toHaveFocus();
    await expect
      .poll(() => field().hasAttribute("data-focus-within"))
      .toBe(true);

    // And with the pointer
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.click(sydney);
    await expect.element(sydney).not.toBeInTheDocument();
    await expect.element(box).toHaveFocus();
    await expect
      .poll(() => field().hasAttribute("data-focus-within"))
      .toBe(true);
  });

  it("shows a provider's first few results, and the rest when asked", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) => {
      addPlacesSearch(
        terria,
        "Gazetteer",
        Array.from({ length: 7 }, (_, i) => ({
          name: `Sydney ${i + 1}`,
          longitude: 151,
          latitude: -34
        }))
      );
    });
    await userEvent.type(
      screen.getByRole("combobox", { name: "Search for locations" }),
      "syd"
    );
    await userEvent.keyboard("{Enter}");
    await expect
      .element(screen.getByRole("option", { name: "Sydney 5" }))
      .toBeVisible();
    expect(screen.getByRole("option", { name: "Sydney 6" }).query()).toBeNull();

    await userEvent.click(
      screen.getByRole("option", { name: "View more Gazetteer results" })
    );

    await expect
      .element(screen.getByRole("option", { name: "Sydney 7" }))
      .toBeVisible();
  });

  it("closes the results on a click elsewhere, and opens them on a click in the box", async () => {
    const { viewState, screen } = await renderWithTerria(
      <>
        <SearchBox />
        {/* Clear of the results' popover */}
        <button style={{ marginBlockStart: 400 }}>Elsewhere</button>
      </>,
      (terria) => addPlacesSearch(terria, "Gazetteer", PLACES)
    );
    const box = screen.getByRole("combobox", { name: "Search for locations" });
    const results = screen.getByRole("listbox", { name: "Search Results" });
    await userEvent.type(box, "syd");
    await userEvent.keyboard("{Enter}");
    await expect.element(results).toBeVisible();

    // Clicks in the results leave them open
    await userEvent.click(
      screen.getByRole("option", { name: "Gazetteer (2) expanded" })
    );
    await expect.element(results).toBeVisible();

    await userEvent.click(screen.getByText("Elsewhere"));
    await expect.element(results).not.toBeInTheDocument();
    expect(viewState.searchState.locationSearchText).toBe("syd");

    await userEvent.click(box);
    await expect.element(results).toBeVisible();

    // Or, from the keyboard, Enter, searching again
    await userEvent.click(screen.getByText("Elsewhere"));
    await expect.element(results).not.toBeInTheDocument();
    (box.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(results).toBeVisible();
  });

  it("closes the results when Tab leaves the search box", async () => {
    const { screen } = await renderWithTerria(
      <>
        <SearchBox />
        <button>After</button>
      </>,
      (terria) => addPlacesSearch(terria, "Gazetteer", PLACES)
    );
    const results = screen.getByRole("listbox", { name: "Search Results" });
    await userEvent.type(
      screen.getByRole("combobox", { name: "Search for locations" }),
      "syd"
    );
    await expect.element(results).toBeVisible();

    await userEvent.keyboard("{Tab}");

    await expect
      .element(screen.getByRole("button", { name: "After" }))
      .toHaveFocus();
    await expect.element(results).not.toBeInTheDocument();
  });

  it("closes the results on Escape, keeping the search, and clears it on the next", async () => {
    const { viewState, screen } = await renderWithTerria(
      <SearchBox />,
      (terria) => addPlacesSearch(terria, "Gazetteer", PLACES)
    );
    const box = screen.getByRole("combobox", { name: "Search for locations" });
    const results = screen.getByRole("listbox", { name: "Search Results" });
    await userEvent.type(box, "syd");
    await expect.element(results).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await expect.element(results).not.toBeInTheDocument();
    await expect.element(box).toHaveValue("syd");
    await expect.element(box).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await expect.element(box).toHaveValue("");
    expect(viewState.searchState.locationSearchText).toBe("");
  });

  it("opens the results again when the search box gets focus, without searching", async () => {
    let provider: ReturnType<typeof addPlacesSearch> | undefined;
    const { screen } = await renderWithTerria(
      <>
        <SearchBox />
        {/* Clear of the results' popover */}
        <button style={{ marginBlockStart: 400 }}>Elsewhere</button>
      </>,
      (terria) => {
        provider = addPlacesSearch(terria, "Gazetteer", PLACES);
      }
    );
    const box = screen.getByRole("combobox", { name: "Search for locations" });
    const results = screen.getByRole("listbox", { name: "Search Results" });
    await userEvent.type(box, "syd");
    await userEvent.keyboard("{Enter}");
    await expect
      .element(screen.getByRole("option", { name: "Sydney NSW" }))
      .toBeVisible();
    await userEvent.click(screen.getByText("Elsewhere"));
    await expect.element(results).not.toBeInTheDocument();
    const search = vi.spyOn(provider!, "search");

    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");

    await expect.element(box).toHaveFocus();
    await expect
      .element(screen.getByRole("option", { name: "Sydney NSW" }))
      .toBeVisible();
    expect(search).not.toHaveBeenCalled();
  });

  it("opens the results again on ↓, as they were, without searching", async () => {
    let provider: ReturnType<typeof addPlacesSearch> | undefined;
    const { viewState, screen } = await renderWithTerria(
      <SearchBox />,
      (terria) => {
        provider = addPlacesSearch(terria, "Gazetteer", PLACES);
      }
    );
    const results = screen.getByRole("listbox", { name: "Search Results" });
    await userEvent.type(
      screen.getByRole("combobox", { name: "Search for locations" }),
      "syd"
    );
    await userEvent.keyboard("{Enter}");
    await expect
      .element(screen.getByRole("option", { name: "Sydney NSW" }))
      .toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(results).not.toBeInTheDocument();
    const search = vi.spyOn(provider!, "search");
    const searchAll = vi.spyOn(viewState.searchState, "searchLocations");

    await userEvent.keyboard("{ArrowDown}");

    await expect
      .element(screen.getByRole("option", { name: "Sydney NSW" }))
      .toBeVisible();
    expect(search).not.toHaveBeenCalled();
    expect(searchAll).not.toHaveBeenCalled();
  });

  it("collapses a provider's results, and expands them again", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
      addPlacesSearch(terria, "Gazetteer", PLACES)
    );
    await userEvent.type(
      screen.getByRole("combobox", { name: "Search for locations" }),
      "syd"
    );
    await userEvent.keyboard("{Enter}");
    const sydney = screen.getByRole("option", { name: "Sydney NSW" });
    await expect.element(sydney).toBeVisible();

    await userEvent.click(
      screen.getByRole("option", { name: "Gazetteer (2) expanded" })
    );
    await expect.element(sydney).not.toBeInTheDocument();

    // From the box, as the arrow keys reach the group
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect.element(sydney).toBeVisible();
  });

  it("shows every provider's results again for a new search", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
      addPlacesSearch(terria, "Gazetteer", PLACES)
    );
    const box = screen.getByRole("combobox", { name: "Search for locations" });
    await userEvent.type(box, "syd");
    await userEvent.click(
      screen.getByRole("option", { name: "Gazetteer (2) expanded" })
    );

    await userEvent.clear(box);
    await userEvent.type(box, "melb");

    await expect
      .element(screen.getByRole("option", { name: "Melbourne VIC" }))
      .toBeVisible();
  });

  it("says whether a group is collapsed, as a disclosure does", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
      addPlacesSearch(terria, "Gazetteer", PLACES)
    );
    await userEvent.type(
      screen.getByRole("combobox", { name: "Search for locations" }),
      "syd"
    );
    await userEvent.keyboard("{Enter}");
    const expanded = screen.getByRole("option", {
      name: "Gazetteer (2) expanded",
      exact: true
    });
    await expect.element(expanded).toBeVisible();

    await userEvent.click(expanded);

    await expect
      .element(
        screen.getByRole("option", {
          name: "Gazetteer (2) collapsed",
          exact: true
        })
      )
      .toBeVisible();
  });

  it("goes back to editing the search on ← or →, leaving the groups as they are", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) =>
      addPlacesSearch(terria, "Gazetteer", PLACES)
    );
    const box = screen.getByRole("combobox", { name: "Search for locations" });
    await userEvent.type(box, "syd");
    await userEvent.keyboard("{Enter}");
    const sydney = screen.getByRole("option", { name: "Sydney NSW" });
    await expect.element(sydney).toBeVisible();

    await userEvent.keyboard("{ArrowDown}");
    await expect.element(box).toHaveAttribute("aria-activedescendant");
    await userEvent.keyboard("{ArrowLeft}");

    await expect.element(box).not.toHaveAttribute("aria-activedescendant");
    expect((box.element() as HTMLInputElement).selectionStart).toBe(2);
    await expect.element(sydney).toBeVisible();
  });

  it("leaves out places outside the map's search area", async () => {
    const { screen } = await renderWithTerria(<SearchBox />, (terria) => {
      runInAction(() =>
        terria.configParameters.update(ConfigStrata.definition, {
          searchBarConfig: {
            ...DEFAULT_SEARCH_BAR_CONFIG,
            // Around Sydney
            boundingBoxLimit: { west: 150, south: -35, east: 152, north: -33 }
          }
        })
      );
      addPlacesSearch(terria, "Gazetteer", PLACES);
    });
    await userEvent.type(
      screen.getByRole("combobox", { name: "Search for locations" }),
      "s"
    );
    await userEvent.keyboard("{Enter}");

    await expect
      .element(screen.getByRole("option", { name: "Sydney NSW" }))
      .toBeVisible();
    expect(
      screen.getByRole("option", { name: "Sydney, Nova Scotia" }).query()
    ).toBeNull();
  });
});

const PLACES = [
  { name: "Sydney NSW", longitude: 151.2, latitude: -33.87 },
  { name: "Sydney, Nova Scotia", longitude: -60.19, latitude: 46.14 },
  { name: "Melbourne VIC", longitude: 144.96, latitude: -37.81 }
];

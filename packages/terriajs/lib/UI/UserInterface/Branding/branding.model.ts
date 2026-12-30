import type Terria from "../../../Models/Terria";

// Terria's own, where the map's config brands it no other way
const TERRIA_BRANDING =
  '<a target="_blank" href="http://terria.io"><img src="images/terria_logo.png" height="52" title="Version: {{ version }}" /></a>';

/**
 * The map's branding, as HTML: its config's brandBarElements, or Terria's, with
 * `{{ version }}` filled in
 */
export const brandingHtml = (terria: Terria, version = "Unknown"): string[] =>
  (terria.configParameters.brandBarElements ?? [TERRIA_BRANDING])
    .filter((html) => html.length > 0)
    .map((html) => html.replace(/\{\{\s*version\s*\}\}/g, version));

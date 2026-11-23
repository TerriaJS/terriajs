import DOMPurify from "dompurify";
import type Terria from "../../../Models/Terria";

// Terria's own, where the map's config brands it no other way
const TERRIA_BRANDING =
  '<a target="_blank" href="http://terria.io"><img src="images/terria_logo.png" height="52" title="Version: {{ version }}" /></a>';

// Its own instance, so its hook leaves DOMPurify's other users alone
const purify = DOMPurify(window);
// A link that opens elsewhere doesn't hand that page the map's window
purify.addHook("afterSanitizeAttributes", (node) => {
  if (node.hasAttribute("target"))
    node.setAttribute("rel", "noopener noreferrer");
});

/**
 * The map's branding, as HTML safe to show as React elements: its config's
 * brandBarElements, or Terria's, with `{{ version }}` filled in. The config's
 * HTML is the map author's, so it's sanitised, keeping where its links open
 */
export const brandingHtml = (terria: Terria, version = "Unknown"): string[] =>
  (terria.configParameters.brandBarElements ?? [TERRIA_BRANDING])
    .filter((html) => html.length > 0)
    .map((html) =>
      purify.sanitize(html.replace(/\{\{\s*version\s*\}\}/g, version), {
        ADD_ATTR: ["target"]
      })
    );

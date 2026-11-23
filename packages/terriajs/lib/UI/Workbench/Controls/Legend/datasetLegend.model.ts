import { getMakiIcon } from "../../../../Map/Icons/Maki/MakiIcons";
import proxyCatalogItemUrl from "../../../../Models/Catalog/proxyCatalogItemUrl";
import hasTraits from "../../../../Models/Definition/hasTraits";
import type Model from "../../../../Models/Definition/Model";
import type { LegendItemTraits } from "../../../../Traits/TraitsClasses/LegendTraits";
import LegendOwnerTraits from "../../../../Traits/TraitsClasses/LegendOwnerTraits";
import type { WorkbenchDataset } from "../../workbench.model";

/** A legend drawn by its server, shown as an image */
export type ImageLegend = {
  kind: "image";
  title: string | undefined;
  /** The image, proxied as the dataset's other requests are */
  src: string;
  /** Where it opens in a new tab, only ever a web page; none for an image
   * written into its URL */
  href: string | undefined;
  /** How much bigger or smaller than its own size the image shows */
  imageScaling: number;
  backgroundColor: string | undefined;
};

/**
 * A legend its server publishes as something other than an image, such as a
 * page or a PDF: linked to, to open in a new tab
 */
export type LinkLegend = {
  kind: "link";
  title: string | undefined;
  /** Where it opens, proxied as the dataset's other requests are; only ever a
   * web page */
  href: string;
};

/** One row of a generated legend: what it looks like on the map, and what it
 * means */
export type LegendItem = {
  /** Its colour, where it has no image */
  color: string | undefined;
  /** A CSS border around its colour, where it has one */
  outline: string | undefined;
  /** An image or map marker in place of its colour */
  image: { src: string; rotation: number } | undefined;
  titleAbove: string | undefined;
  title: string | undefined;
  /** Every title, where the title shows only the first few */
  allTitles: string | undefined;
  titleBelow: string | undefined;
  /** Set apart from the row above it */
  spaceAbove: boolean;
};

/** A legend the map draws from its items */
export type GeneratedLegend = {
  kind: "generated";
  title: string | undefined;
  backgroundColor: string | undefined;
  items: LegendItem[];
};

/** One of a dataset's legends, as its card shows it */
export type DatasetLegend = ImageLegend | LinkLegend | GeneratedLegend;

// The image types a browser draws, as a legend's MIME type or URL says
const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/gif",
  "image/png",
  "image/svg+xml",
  "image/bmp",
  "image/x-bmp"
]);
const IMAGE_EXTENSION = /\.(png|jpe?g|gif|svg)$/i;

// Absolute, as a legend opened in a new tab can't resolve a relative URL.
// None for a URL that can't be read, such as one with no host: a slip in a
// catalogue, which a share link can set, mustn't stop the workbench drawing
const absolute = (url: string): URL | undefined => {
  try {
    return new URL(url, window.location.href);
  } catch {
    return undefined;
  }
};

// A legend's URL comes from the catalogue, which a share link can set: only
// the web's own schemes open, and an image written into the URL only shows
const isWebPage = (url: URL): boolean =>
  url.protocol === "http:" || url.protocol === "https:";
const isImageData = (url: URL): boolean =>
  url.protocol === "data:" && /^data:image\//i.test(url.href);

// An image, as its URL says: one written into it, a file named as one, or a
// request for one in an image format, as a map server's legend request is.
// Only the file's own name counts, not an image type mentioned past it
const isImageUrl = (url: URL): boolean =>
  isImageData(url) ||
  IMAGE_EXTENSION.test(url.pathname) ||
  [...url.searchParams].some(
    ([name, value]) =>
      name.toLowerCase() === "format" &&
      IMAGE_MIME_TYPES.has(value.toLowerCase())
  );

// An image to show, where its URL is the web's or an image's
const safeImage = (url: string | undefined): string | undefined => {
  if (!url) {
    return undefined;
  }

  const resolved = absolute(url);
  return resolved && (isWebPage(resolved) || isImageData(resolved))
    ? resolved.toString()
    : undefined;
};

// A marker is one of the map's own icons, drawn in the item's colours, or
// otherwise the URL of an image
const markerImage = (item: Model<LegendItemTraits>): string | undefined =>
  item.marker
    ? (getMakiIcon(
        item.marker,
        // The icon needs a colour, as the map draws it
        item.color ?? "#fff",
        item.outlineWidth,
        item.outlineColor,
        item.imageHeight,
        item.imageWidth
      ) ?? item.marker)
    : item.imageUrl;

// The first few titles, and all of them, where an item has many
const titles = (
  item: Model<LegendItemTraits>
): Pick<LegendItem, "title" | "allTitles"> => {
  if (!item.multipleTitles) {
    return { title: item.title, allTitles: undefined };
  }

  const shown = item.multipleTitles.slice(0, item.maxMultipleTitlesShowed);
  if (shown.length === item.multipleTitles.length) {
    return { title: shown.join(", "), allTitles: undefined };
  }

  return {
    title: `${shown.join(", ")}…`,
    allTitles: item.multipleTitles.join(", ")
  };
};

const legendItem = (item: Model<LegendItemTraits>): LegendItem => {
  const src = safeImage(markerImage(item));

  return {
    color: src ? undefined : item.color,
    outline:
      !src && item.outlineColor && item.outlineWidth
        ? `${item.outlineWidth}px ${item.outlineStyle ?? "solid"} ${item.outlineColor}`
        : undefined,
    image: src ? { src, rotation: item.rotation } : undefined,
    titleAbove: item.titleAbove,
    ...titles(item),
    titleBelow: item.titleBelow,
    spaceAbove: item.addSpacingAbove ?? false
  };
};

/**
 * A dataset's legends, in order: drawn by a server and shown from its URL,
 * linked to where the browser can't draw it, leaving out any whose URL can't
 * be read or isn't a web page or an image, or generated from their items,
 * each on its own background or the dataset's. None where the dataset hides
 * its legend in the workbench
 */
export const datasetLegends = (dataset: WorkbenchDataset): DatasetLegend[] => {
  const { item } = dataset;
  if (
    !hasTraits(item, LegendOwnerTraits, "legends") ||
    (hasTraits(item, LegendOwnerTraits, "hideLegendInWorkbench") &&
      item.hideLegendInWorkbench)
  ) {
    return [];
  }

  // The dataset's background for its legends, behind each that has none of
  // its own: transparent legends need one to read on the card
  const datasetBackground = hasTraits(
    item,
    LegendOwnerTraits,
    "legendBackgroundColor"
  )
    ? item.legendBackgroundColor
    : undefined;

  return item.legends.flatMap((legend): DatasetLegend[] => {
    const backgroundColor = legend.backgroundColor ?? datasetBackground;

    if (!legend.url) {
      return legend.items.length === 0
        ? []
        : [
            {
              kind: "generated",
              title: legend.title,
              backgroundColor,
              items: legend.items.map(legendItem)
            }
          ];
    }

    const own = absolute(legend.url);
    const url = absolute(proxyCatalogItemUrl(item, legend.url));
    if (!own || !url) {
      return [];
    }

    const isImage =
      (legend.urlMimeType !== undefined &&
        IMAGE_MIME_TYPES.has(legend.urlMimeType)) ||
      isImageUrl(own);
    const opens = isWebPage(url);

    if (!isImage) {
      return opens
        ? [{ kind: "link", title: legend.title, href: url.toString() }]
        : [];
    }

    if (!opens && !isImageData(url)) {
      return [];
    }

    return [
      {
        kind: "image",
        title: legend.title,
        src: url.toString(),
        href: opens ? url.toString() : undefined,
        imageScaling: legend.imageScaling ?? 1,
        backgroundColor
      }
    ];
  });
};

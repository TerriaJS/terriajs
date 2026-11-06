import UrlTemplateImageryCatalogItem from "../../Models/Catalog/CatalogItems/UrlTemplateImageryCatalogItem";
import CatalogMemberFactory from "../../Models/Catalog/CatalogMemberFactory";
import CommonStrata from "../../Models/Definition/CommonStrata";
import type Terria from "../../Models/Terria";

/** A base map by its name, or its name and other traits */
export type BaseMapSpec =
  | string
  | {
      name: string;
      preferredViewerMode?: string;
      disableOpacityControl?: boolean;
    };

/** Every base map's picture: a pixel */
export const BASE_MAP_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

/**
 * Gives the map base maps to choose from, each with the id `base-map-<name>`.
 * Their tiles never load: what's tested is choosing them
 */
export const addBaseMaps = (
  terria: Terria,
  specs: readonly BaseMapSpec[]
): void => {
  // Their catalog type, as an app registers all of them at its start
  CatalogMemberFactory.register(
    UrlTemplateImageryCatalogItem.type,
    UrlTemplateImageryCatalogItem
  );
  terria.baseMapsModel.loadFromJson(CommonStrata.definition, {
    items: specs.map((spec) => {
      const { name, ...traits } =
        typeof spec === "string" ? { name: spec } : spec;
      return {
        item: {
          id: `base-map-${name}`,
          name,
          type: "url-template-imagery",
          url: `https://tiles.invalid/${name}/{z}/{x}/{y}.png`,
          ...traits
        },
        image: BASE_MAP_IMAGE
      };
    })
  });
};

/** The base map addBaseMaps gave the map, by its name */
export const baseMap = (terria: Terria, name: string) => {
  const item = terria.baseMapsModel.baseMapItems.find(
    (choice) => choice.item.uniqueId === `base-map-${name}`
  )?.item;
  if (!item) throw new Error(`No base map named ${name}`);
  return item;
};

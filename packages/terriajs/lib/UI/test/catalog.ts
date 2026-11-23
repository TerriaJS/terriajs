import { runInAction } from "mobx";
import CatalogGroup from "../../Models/Catalog/CatalogGroup";
import UrlTemplateImageryCatalogItem from "../../Models/Catalog/CatalogItems/UrlTemplateImageryCatalogItem";
import CommonStrata from "../../Models/Definition/CommonStrata";
import type Terria from "../../Models/Terria";
import { TILES } from "./tiles";

/** A catalogue group, with its members, or a dataset */
export type CatalogNode = { name: string; members?: readonly CatalogNode[] };

const addMember = (
  terria: Terria,
  parent: CatalogGroup,
  node: CatalogNode
): void => {
  // Paths from the catalogue's root, "/": "/Boundaries/Suburbs"
  const id = `${parent.uniqueId === "/" ? "" : parent.uniqueId}/${node.name}`;
  const model = node.members
    ? new CatalogGroup(id, terria)
    : new UrlTemplateImageryCatalogItem(id, terria);
  runInAction(() => {
    model.setTrait(CommonStrata.definition, "name", node.name);
    if (model instanceof UrlTemplateImageryCatalogItem) {
      model.setTrait(
        CommonStrata.definition,
        "url",
        `${TILES}/{z}/{x}/{y}.png`
      );
    }
    terria.addModel(model);
    parent.add(CommonStrata.definition, model);
  });
  if (model instanceof CatalogGroup) {
    for (const member of node.members ?? []) addMember(terria, model, member);
  }
};

/**
 * Fills the map's catalogue with groups and datasets, by name, drawn from the
 * test tile server
 */
export const addCatalog = (
  terria: Terria,
  nodes: readonly CatalogNode[]
): void => {
  const root = terria.getModelById(CatalogGroup, "/");
  if (!root) throw new Error("The map has no catalogue");
  for (const node of nodes) addMember(terria, root, node);
};

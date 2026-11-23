import { moveItems } from "@terria/design-system";
import { action } from "mobx";
import type { DroppableCollectionReorderEvent } from "react-aria-components";
import CatalogMemberMixin from "../../ModelMixins/CatalogMemberMixin";
import MappableMixin from "../../ModelMixins/MappableMixin";
import CommonStrata from "../../Models/Definition/CommonStrata";
import type { BaseModel } from "../../Models/Definition/Model";
import type Terria from "../../Models/Terria";

/** A dataset on the map, as the workbench lists it */
export type WorkbenchDataset = {
  id: string;
  name: string;
  /** Whether it's shown on the map; undefined where it can't be */
  shown: boolean | undefined;
  item: BaseModel;
};

/** The map's datasets, in the workbench's order */
export const workbenchDatasets = (terria: Terria): WorkbenchDataset[] =>
  terria.workbench.items.map((item) => ({
    id: item.uniqueId ?? "",
    name:
      (CatalogMemberMixin.isMixedInto(item) ? item.name : undefined) ??
      item.uniqueId ??
      "",
    shown: MappableMixin.isMixedInto(item) ? item.show : undefined,
    item
  }));

/** Shows a dataset on the map, or hides it */
export const setDatasetShown = action(
  (dataset: WorkbenchDataset, shown: boolean): void => {
    if (MappableMixin.isMixedInto(dataset.item)) {
      dataset.item.setTrait(CommonStrata.user, "show", shown);
    }
  }
);

/**
 * Moves the datasets dragged to where they were dropped, keeping the rest in
 * order
 */
export const reorderDatasets = action(
  (terria: Terria, event: DroppableCollectionReorderEvent): void => {
    moveItems(workbenchDatasets(terria), event.keys, event.target).forEach(
      (dataset, index) => {
        if (terria.workbench.items[index] !== dataset.item) {
          terria.workbench.moveItemToIndex(dataset.item, index);
        }
      }
    );
  }
);

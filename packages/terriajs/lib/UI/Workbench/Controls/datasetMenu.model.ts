import i18next from "i18next";
import { action, runInAction } from "mobx";
import createGuid from "terriajs-cesium/Source/Core/createGuid";
import SplitDirection from "terriajs-cesium/Source/Scene/SplitDirection";
import addUserCatalogMember from "../../../Models/Catalog/addUserCatalogMember";
import SplitItemReference from "../../../Models/Catalog/CatalogReferences/SplitItemReference";
import CommonStrata from "../../../Models/Definition/CommonStrata";
import hasTraits from "../../../Models/Definition/hasTraits";
import type Terria from "../../../Models/Terria";
import SplitterTraits from "../../../Traits/TraitsClasses/SplitterTraits";
import type { WorkbenchDataset } from "../workbench.model";

/**
 * Whether a dataset can be compared with a copy of it, either side of the
 * splitter: where the map's config allows the splitter, the dataset can be
 * split and doesn't say not to, and the map can show one
 */
export const canCompareDataset = (
  terria: Terria,
  dataset: WorkbenchDataset
): boolean => {
  const { item } = dataset;
  return (
    !terria.configParameters.disableSplitter &&
    hasTraits(item, SplitterTraits, "splitDirection") &&
    hasTraits(item, SplitterTraits, "disableSplitter") &&
    !item.disableSplitter &&
    item.splitDirection !== undefined &&
    terria.currentViewer.canShowSplitter
  );
};

/**
 * Compares a dataset with a copy of it, either side of the splitter: the
 * dataset on the right, unless it's already on a side, the copy on the
 * other, named as one. The copy joins the catalogue, as what's shared must
 */
export const compareDataset = action(
  (terria: Terria, dataset: WorkbenchDataset): void => {
    const { item } = dataset;
    if (!hasTraits(item, SplitterTraits, "splitDirection")) {
      return;
    }
    if (item.splitDirection === SplitDirection.NONE) {
      item.setTrait(CommonStrata.user, "splitDirection", SplitDirection.RIGHT);
    }

    const copy = new SplitItemReference(createGuid(), terria);
    copy.setTrait(CommonStrata.user, "splitSourceItemId", item.uniqueId);
    terria.addModel(copy);
    terria.showSplitter = true;

    void copy
      .loadReference()
      .then(() => {
        runInAction(() => {
          const target = copy.target;
          if (!target) {
            return;
          }
          target.setTrait(
            CommonStrata.user,
            "name",
            i18next.t(($) => $.splitterTool.workbench.copyName, {
              name: dataset.name
            })
          );
          target.setTrait(
            CommonStrata.user,
            "splitDirection",
            item.splitDirection === SplitDirection.LEFT
              ? SplitDirection.RIGHT
              : SplitDirection.LEFT
          );
        });
        return addUserCatalogMember(terria, copy, { open: false });
      })
      .catch((error: unknown) => terria.raiseErrorToUser(error));
  }
);

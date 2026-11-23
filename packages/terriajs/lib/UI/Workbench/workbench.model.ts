import { moveItems } from "@terria/design-system";
import { action } from "mobx";
import type { DroppableCollectionReorderEvent } from "react-aria-components";
import {
  Category,
  DataSourceAction
} from "../../Core/Analytics/analyticEvents";
import getDereferencedIfExists from "../../Core/getDereferencedIfExists";
import getPath from "../../Core/getPath";
import markdownToHtml from "../../Core/markdownToHtml";
import TerriaError from "../../Core/TerriaError";
import CatalogMemberMixin from "../../ModelMixins/CatalogMemberMixin";
import MappableMixin from "../../ModelMixins/MappableMixin";
import TimeVarying from "../../ModelMixins/TimeVarying";
import CommonStrata from "../../Models/Definition/CommonStrata";
import hasTraits from "../../Models/Definition/hasTraits";
import type { BaseModel } from "../../Models/Definition/Model";
import getAncestors from "../../Models/getAncestors";
import type Terria from "../../Models/Terria";
import type ViewState from "../../ReactViewModels/ViewState";
import OpacityTraits from "../../Traits/TraitsClasses/OpacityTraits";

/**
 * An error behind a dataset's problem, for developers: one of the map's own,
 * with its message as safe HTML and the errors it came from, or any other,
 * with its message and where it was thrown
 */
export type ProblemDetail =
  | {
      kind: "terria";
      messageHtml: string;
      causes: readonly ProblemDetail[];
    }
  | { kind: "error"; message: string; stack: string | undefined };

/** Something that went wrong loading a dataset */
export type DatasetProblem = {
  title: string;
  messageHtml: string;
  /** The errors behind its message; none where there's nothing more to it */
  details: readonly ProblemDetail[];
};

const problemDetail = (error: TerriaError | Error): ProblemDetail =>
  error instanceof TerriaError
    ? {
        kind: "terria",
        messageHtml: markdownToHtml(error.message),
        causes: (error.originalError ?? []).map(problemDetail)
      }
    : { kind: "error", message: error.message, stack: error.stack };

// The problem's message is its most important error's. Where that isn't the
// top error's own, the whole tree is behind it; otherwise, what it came from
const problemDetails = (error: TerriaError): ProblemDetail[] =>
  error.message !== error.highestImportanceError.message
    ? [problemDetail(error)]
    : (error.originalError ?? []).map(problemDetail);

const datasetProblem = (error: TerriaError): DatasetProblem => {
  const { title, message } = error.highestImportanceError;
  return {
    title,
    messageHtml: markdownToHtml(message),
    details: problemDetails(error)
  };
};

/** A dataset on the map, as the workbench lists it */
export type WorkbenchDataset = {
  id: string;
  name: string;
  /** Whether it's shown on the map; undefined where it can't be */
  shown: boolean | undefined;
  /** Whether its card is open, to its actions */
  isOpen: boolean;
  canZoomTo: boolean;
  canShowAbout: boolean;
  /** Its opacity, from 0 to 1; undefined where it can't be changed */
  opacity: number | undefined;
  /** What went wrong loading it: each problem's title, its message as safe
   * HTML, and the errors behind it */
  problems: readonly DatasetProblem[];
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
    // Only a catalog member can be closed
    isOpen: !CatalogMemberMixin.isMixedInto(item) || item.isOpenInWorkbench,
    canZoomTo: MappableMixin.isMixedInto(item) && !item.disableZoomTo,
    canShowAbout:
      CatalogMemberMixin.isMixedInto(item) && !item.disableAboutData,
    opacity: datasetOpacity(item),
    problems: terria.workbench.getItemErrors(item).map(datasetProblem),
    item
  }));

// Its opacity, where it has one and doesn't say not to change it
const datasetOpacity = (item: BaseModel): number | undefined => {
  if (
    !hasTraits(item, OpacityTraits, "opacity") ||
    (hasTraits(item, OpacityTraits, "disableOpacityControl") &&
      item.disableOpacityControl)
  ) {
    return undefined;
  }
  return item.opacity;
};

/** Sets a dataset's opacity, from 0 to 1 */
export const setDatasetOpacity = action(
  (dataset: WorkbenchDataset, opacity: number): void => {
    if (hasTraits(dataset.item, OpacityTraits, "opacity")) {
      dataset.item.setTrait(CommonStrata.user, "opacity", opacity);
    }
  }
);

/** Opens a dataset's card, to its actions, or closes it */
export const setDatasetOpen = action(
  (dataset: WorkbenchDataset, open: boolean): void => {
    if (CatalogMemberMixin.isMixedInto(dataset.item)) {
      dataset.item.setTrait(CommonStrata.user, "isOpenInWorkbench", open);
    }
  }
);

/** Zooms the map to a dataset, telling the user if it can't */
export const zoomToDataset = (
  terria: Terria,
  dataset: WorkbenchDataset
): void => {
  if (MappableMixin.isMixedInto(dataset.item)) {
    terria.currentViewer
      .zoomTo(dataset.item)
      .catch((error: unknown) => terria.raiseErrorToUser(error));
  }
};

/**
 * Shows what a dataset is about, in the catalogue, with the groups it's in
 * opened to it
 */
export const showAboutDataset = action(
  (viewState: ViewState, dataset: WorkbenchDataset): void => {
    getAncestors(dataset.item)
      .map((ancestor) => getDereferencedIfExists(ancestor))
      .forEach((group) => group.setTrait(CommonStrata.user, "isOpen", true));
    void viewState
      .viewCatalogMember(dataset.item)
      .then((result) => result.raiseError(viewState.terria));
  }
);

/** Shows a dataset on the map, or hides it */
export const setDatasetShown = action(
  (dataset: WorkbenchDataset, shown: boolean): void => {
    if (MappableMixin.isMixedInto(dataset.item)) {
      dataset.item.setTrait(CommonStrata.user, "show", shown);
    }
  }
);

/** Whether every dataset that can be shown is hidden */
export const allDatasetsHidden = (terria: Terria): boolean =>
  terria.workbench.items
    .filter((item) => MappableMixin.isMixedInto(item))
    .every((item) => !item.show);

/** Shows every dataset on the map, or hides them all */
export const setAllDatasetsShown = action(
  (terria: Terria, shown: boolean): void => {
    if (shown) {
      terria.workbench.enableAll();
    } else {
      terria.workbench.disableAll();
    }
  }
);

/** Whether any dataset is open in the workbench */
export const anyDatasetOpen = (terria: Terria): boolean =>
  !terria.workbench.shouldExpandAll;

/** Opens every dataset in the workbench, or closes them all */
export const setAllDatasetsOpen = action(
  (terria: Terria, open: boolean): void => {
    if (open) {
      terria.workbench.expandAll();
    } else {
      terria.workbench.collapseAll();
    }
  }
);

/**
 * Removes every dataset from the map, with the features picked from them and
 * their place on the timeline
 */
export const removeAllDatasets = action((terria: Terria): void => {
  terria.workbench.items.forEach((item) => {
    terria.analytics.logEvent(
      Category.dataSource,
      DataSourceAction.removeAllFromWorkbench,
      getPath(item)
    );
    terria.removeSelectedFeaturesForModel(item);
  });
  terria.workbench.removeAll();
  terria.timelineStack.removeAll();
});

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

/**
 * Removes a dataset from the map, with the features picked from it and its
 * place on the timeline
 */
export const removeDataset = action(
  (terria: Terria, dataset: WorkbenchDataset): void => {
    const { item } = dataset;
    terria.workbench.remove(item);
    terria.removeSelectedFeaturesForModel(item);
    if (TimeVarying.is(item)) {
      terria.timelineStack.remove(item);
    }
    terria.analytics.logEvent(
      Category.dataSource,
      DataSourceAction.removeFromWorkbench,
      getPath(item)
    );
  }
);

import { Separator, SortableList } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useId, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { reorderDatasets, workbenchDatasets } from "./workbench.model";
import { WorkbenchActions } from "./WorkbenchActions";
import { WorkbenchItem } from "./WorkbenchItem";
import "./Workbench.css";

type WorkbenchProps = {
  className?: string;
};

/**
 * The map's datasets, set apart from what's above by a line, under a heading
 * saying how many, with actions for them all: a card for each, in the
 * workbench's order, which dragging a card's header changes. The cards take
 * the rest of its height, and scroll there. Left out, line and all, while
 * there are none
 */
const Workbench = observer(
  ({ className }: WorkbenchProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const headingId = useId();
    const datasets = workbenchDatasets(terria);

    if (datasets.length === 0) {
      return null;
    }

    return (
      <section
        aria-labelledby={headingId}
        className={clsx("tjs-workbench tds-stack tds-flex-gap-md", className)}
      >
        <Separator variant="secondary" />
        <div className="tds-row tds-items-center tds-justify-between">
          <h2 id={headingId} className="tjs-workbench__heading tds-body-xs">
            {t(($) => $.workbench.label)} ({datasets.length})
          </h2>
          <WorkbenchActions />
        </div>
        {/* Scrolls on its own, under the heading and its actions */}
        <div className="tjs-workbench__datasets">
          {/* Dragged by its header; the dragged card itself shows where it
              would land */}
          <SortableList
            aria-labelledby={headingId}
            items={datasets}
            getItemText={(dataset) => dataset.name}
            dragFrom="handle"
            dropIndicator="item"
            onReorder={(event) => reorderDatasets(terria, event)}
            className="tjs-workbench__list"
          >
            {(dataset, { isDragging }) => (
              <WorkbenchItem dataset={dataset} isDragging={isDragging} />
            )}
          </SortableList>
        </div>
      </section>
    );
  }
);

export { Workbench };
export type { WorkbenchProps };

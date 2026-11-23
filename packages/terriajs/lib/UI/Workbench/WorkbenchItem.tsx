import {
  Button,
  Disclosure,
  Separator,
  SortableList
} from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { AboutDatasetButton } from "./Controls/AboutDatasetButton";
import { DatasetLegend } from "./Controls/Legend/DatasetLegend";
import { DatasetMenu } from "./Controls/DatasetMenu";
import { DatasetOpacitySlider } from "./Controls/DatasetOpacitySlider";
import { DatasetProblems } from "./Controls/DatasetProblems";
import { DatasetSwitch } from "./Controls/DatasetSwitch";
import { setDatasetOpen, type WorkbenchDataset } from "./workbench.model";
import { ZoomToDatasetButton } from "./Controls/ZoomToDatasetButton";
import "./WorkbenchItem.css";

type WorkbenchItemProps = {
  dataset: WorkbenchDataset;
  /** Being dragged to another place in the workbench */
  isDragging?: boolean;
  className?: string;
};

/**
 * A dataset on the map, as a card in the workbench: its switch, named by the
 * dataset, shows or hides it, and its chevron opens the card to what can be
 * done with it. Its header is the handle that drags it
 */
const WorkbenchItem = observer(
  ({ dataset, isDragging, className }: WorkbenchItemProps): ReactElement => {
    const { t } = useTranslation();

    return (
      <Disclosure
        isExpanded={dataset.isOpen}
        onExpandedChange={(open) => setDatasetOpen(dataset, open)}
        // The content attaches to the header; the card spaces it
        fullWidth
        className={clsx("tjs-workbench-item", className)}
        data-dragging={isDragging || undefined}
      >
        {/* The whole header picks the card up; its switch and buttons
            still work, as a drag starts only once the pointer moves */}
        <SortableList.DragHandle className="tjs-workbench-item__header tds-row tds-items-start tds-flex-gap-md">
          <DatasetSwitch dataset={dataset} />
          <DatasetProblems dataset={dataset} />
          {/* The disclosure's trigger, with no heading around it: the
              dataset's name is the switch's label, and a heading of the
              chevron alone would be empty */}
          <Button
            slot="trigger"
            size="sm"
            variant="ghost"
            isIconOnly
            aria-label={t(($) => $.workbench.datasetDetails, {
              name: dataset.name
            })}
          >
            <Disclosure.Indicator />
          </Button>
        </SortableList.DragHandle>
        <Disclosure.Content>
          <div className="tjs-workbench-item__body tds-stack tds-flex-gap-md">
            <Separator variant="secondary" />
            <div className="tds-row tds-items-center tds-justify-between">
              <div className="tds-row tds-flex-gap-sm">
                <ZoomToDatasetButton dataset={dataset} />
                <AboutDatasetButton dataset={dataset} />
              </div>
              <DatasetMenu dataset={dataset} />
            </div>
            <DatasetOpacitySlider dataset={dataset} />
            <DatasetLegend dataset={dataset} />
          </div>
        </Disclosure.Content>
      </Disclosure>
    );
  }
);

export { WorkbenchItem };
export type { WorkbenchItemProps };

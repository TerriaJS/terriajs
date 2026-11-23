import { SortableList } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { DatasetSwitch } from "./Controls/DatasetSwitch";
import type { WorkbenchDataset } from "./workbench.model";
import "./WorkbenchItem.css";

type WorkbenchItemProps = {
  dataset: WorkbenchDataset;
  /** Being dragged to another place in the workbench */
  isDragging?: boolean;
  className?: string;
};

/**
 * A dataset on the map, as a card in the workbench: its switch, named by the
 * dataset, shows or hides it. Its header is the handle that drags it
 */
const WorkbenchItem = observer(
  ({ dataset, isDragging, className }: WorkbenchItemProps): ReactElement => (
    <div
      className={clsx("tjs-workbench-item", className)}
      data-dragging={isDragging || undefined}
    >
      {/* The whole header picks the card up; its switch still works, as a
          drag starts only once the pointer moves */}
      <SortableList.DragHandle className="tjs-workbench-item__header tds-row tds-items-start tds-flex-gap-md">
        <DatasetSwitch dataset={dataset} />
      </SortableList.DragHandle>
    </div>
  )
);

export { WorkbenchItem };
export type { WorkbenchItemProps };

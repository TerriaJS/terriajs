import { Label, SwitchPrimitive } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { setDatasetShown, type WorkbenchDataset } from "../workbench.model";
import "./DatasetSwitch.css";

type DatasetSwitchProps = {
  dataset: WorkbenchDataset;
  className?: string;
};

/**
 * A dataset's switch, named by it, that shows or hides it on the map; its
 * name alone where it can't be shown
 */
const DatasetSwitch = observer(
  ({ dataset, className }: DatasetSwitchProps): ReactElement => {
    // Named at body size, as the design has it, not the small switch's own
    const name = <span className="tds-body-sm tds-medium">{dataset.name}</span>;
    const classes = clsx("tjs-dataset-switch tds-grow", className);
    if (dataset.shown === undefined) {
      return <div className={classes}>{name}</div>;
    }
    return (
      <SwitchPrimitive
        size="sm"
        isSelected={dataset.shown}
        onChange={(shown) => setDatasetShown(dataset, shown)}
        className={classes}
      >
        <SwitchPrimitive.Content>
          <SwitchPrimitive.Control>
            <SwitchPrimitive.Thumb />
          </SwitchPrimitive.Control>
          <Label>{name}</Label>
        </SwitchPrimitive.Content>
      </SwitchPrimitive>
    );
  }
);

export { DatasetSwitch };
export type { DatasetSwitchProps };

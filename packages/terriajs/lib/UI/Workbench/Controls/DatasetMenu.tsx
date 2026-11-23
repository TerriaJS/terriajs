import { Button, Dropdown } from "@terria/design-system";
import {
  DotsVerticalIcon,
  SplitIcon,
  TrashIcon
} from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { isElementShown } from "../../elements";
import { removeDataset, type WorkbenchDataset } from "../workbench.model";
import { canCompareDataset, compareDataset } from "./datasetMenu.model";

type DatasetMenuProps = {
  dataset: WorkbenchDataset;
  className?: string;
};

/**
 * More that can be done with a dataset, in a menu: comparing it with a copy
 * where it can be, and removing it. Left out when the map's config hides the
 * workbench-item-menu element
 */
const DatasetMenu = observer(
  ({ dataset, className }: DatasetMenuProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();

    if (!isElementShown(terria, "workbench-item-menu")) {
      return null;
    }

    return (
      <Dropdown>
        {/* No tooltip: the dots say there's a menu, which names its items */}
        <Button
          size="sm"
          variant="outline"
          isIconOnly
          aria-label={t(($) => $.workbench.showMoreActionsTitle)}
          className={clsx("tjs-dataset-menu", className)}
        >
          <DotsVerticalIcon aria-hidden />
        </Button>
        <Dropdown.Popover placement="bottom end">
          <Dropdown.Menu>
            {canCompareDataset(terria, dataset) && (
              <Dropdown.Item
                id="compare"
                onAction={() => compareDataset(terria, dataset)}
              >
                <SplitIcon aria-hidden size={16} />
                {t(($) => $.workbench.splitItem)}
              </Dropdown.Item>
            )}
            <Dropdown.Item
              id="remove"
              variant="danger"
              onAction={() => removeDataset(terria, dataset)}
            >
              <TrashIcon aria-hidden size={16} />
              {t(($) => $.workbench.removeFromMap)}
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    );
  }
);

export { DatasetMenu };
export type { DatasetMenuProps };

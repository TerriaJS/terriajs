import {
  Label,
  ToggleButton,
  ToggleButtonGroup,
  TooltipPrimitive
} from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useId, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { baseMapChoices } from "./displaySettings.model";
import { baseMapNote, selectBaseMap } from "../../ViewModels/MapSettings";
import "./BaseMapSwitcher.css";

type BaseMapSwitcherProps = {
  className?: string;
};

/**
 * The base maps to choose from, each its picture, named by its tooltip, and a
 * note when the chosen one can only be seen in 2D or 3D. One stop of the tab
 * order, its arrow keys moving between the base maps
 */
const BaseMapSwitcher = observer(
  ({ className }: BaseMapSwitcherProps): ReactElement => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const labelId = useId();
    const note = baseMapNote(terria);
    const choices = baseMapChoices(terria);
    const selected = choices.find(
      (choice) => choice.item === terria.mainViewer.baseMap
    );

    return (
      <div
        className={clsx(
          "tjs-base-map-switcher tds-stack tds-flex-gap-sm",
          className
        )}
      >
        <Label id={labelId} elementType="span">
          {t(($) => $.settingPanel.baseMap)}
        </Label>
        <ToggleButtonGroup
          aria-labelledby={labelId}
          isDetached
          disallowEmptySelection
          selectedKeys={selected ? [selected.id] : []}
          onSelectionChange={(keys) => {
            const [id] = keys;
            const choice = choices.find((each) => each.id === id);
            if (choice) selectBaseMap(terria, choice.item);
          }}
          className="tjs-base-map-switcher__choices"
        >
          {choices.map((choice) => (
            <TooltipPrimitive key={choice.id}>
              <ToggleButton
                id={choice.id}
                aria-label={choice.name}
                className="tjs-base-map-switcher__choice"
              >
                <img src={choice.image} alt="" />
              </ToggleButton>
              <TooltipPrimitive.Content>
                <TooltipPrimitive.Arrow />
                {choice.name}
              </TooltipPrimitive.Content>
            </TooltipPrimitive>
          ))}
        </ToggleButtonGroup>
        {note && <p className="tds-body-xs">{note}</p>}
      </div>
    );
  }
);

export { BaseMapSwitcher };
export type { BaseMapSwitcherProps };

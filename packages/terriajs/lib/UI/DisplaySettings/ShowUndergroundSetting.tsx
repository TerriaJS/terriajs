import { CheckboxPrimitive, Description, Label } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { hasTerrain, setShowUnderground } from "../../ViewModels/MapSettings";

type ShowUndergroundSettingProps = {
  className?: string;
};

/** Whether what's underneath the terrain shows through it. Only with 3D terrain */
const ShowUndergroundSetting = observer(
  ({ className }: ShowUndergroundSettingProps): ReactElement | null => {
    const { terria } = useViewState();
    const { t } = useTranslation();

    if (!hasTerrain(terria)) {
      return null;
    }

    return (
      <CheckboxPrimitive
        isSelected={!terria.depthTestAgainstTerrainEnabled}
        onChange={(show) => setShowUnderground(terria, show)}
        className={clsx("tjs-show-underground-setting", className)}
      >
        <CheckboxPrimitive.Content>
          <CheckboxPrimitive.Control>
            <CheckboxPrimitive.Indicator />
          </CheckboxPrimitive.Control>
          <Label>{t(($) => $.settingPanel.terrain.showUnderground)}</Label>
        </CheckboxPrimitive.Content>
        <Description>
          {t(($) => $.settingPanel.terrain.showUndergroundHelp)}
        </Description>
      </CheckboxPrimitive>
    );
  }
);

export { ShowUndergroundSetting };
export type { ShowUndergroundSettingProps };

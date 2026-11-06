import { CheckboxPrimitive, Label } from "@terria/design-system";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";

type TimelineSettingProps = {
  className?: string;
};

/** Shows the timeline always, or only with time-varying data on the map */
const TimelineSetting = observer(
  ({ className }: TimelineSettingProps): ReactElement => {
    const { terria } = useViewState();
    const { t } = useTranslation();
    const timeline = terria.timelineStack;

    return (
      <div
        className={clsx(
          "tjs-timeline-setting tds-stack tds-flex-gap-sm",
          className
        )}
      >
        <Label elementType="span">
          {t(($) => $.settingPanel.timeline.title)}
        </Label>
        <CheckboxPrimitive
          isSelected={timeline.alwaysShowingTimeline}
          onChange={(show) => timeline.setAlwaysShowTimeline(show)}
        >
          <CheckboxPrimitive.Content>
            <CheckboxPrimitive.Control>
              <CheckboxPrimitive.Indicator />
            </CheckboxPrimitive.Control>
            <Label>{t(($) => $.settingPanel.timeline.alwaysShow)}</Label>
          </CheckboxPrimitive.Content>
        </CheckboxPrimitive>
      </div>
    );
  }
);

export { TimelineSetting };
export type { TimelineSettingProps };

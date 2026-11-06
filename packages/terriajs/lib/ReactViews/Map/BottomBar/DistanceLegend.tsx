import { observer } from "mobx-react";
import { FC, useEffect, useState } from "react";
import { useTheme } from "styled-components";
import Box from "../../../Styled/Box";
import Text from "../../../Styled/Text";
import { ScaleBar } from "../../../ViewModels/ScaleBar";
import { useViewState } from "../../Context";

interface IDistanceLegendProps {
  scale?: number;
  isPrintMode?: boolean;
}

export const DistanceLegend: FC<IDistanceLegendProps> = observer(
  ({ scale = 1, isPrintMode = false }) => {
    const { terria } = useViewState();
    const theme = useTheme();
    const [scaleBar] = useState(() => new ScaleBar(terria));

    useEffect(
      () => scaleBar.follow({ once: isPrintMode }),
      [scaleBar, isPrintMode]
    );

    const barWidth = ((scaleBar.bar?.width ?? 0) * scale) | 0;
    const distanceLabel = scaleBar.bar?.label;

    const barStyle = {
      width: barWidth + "px",
      left: 5 + (125 - barWidth) / 2 + "px",
      height: "2px"
    };

    return distanceLabel ? (
      <Box
        column
        centered
        css={`
          margin-top: 3px;
          margin-bottom: 3px;
          &:hover {
            background-color: ${theme.charcoalGrey};
          }
        `}
        paddedHorizontally={2}
        className="tjs-legend__distanceLegend"
      >
        <Text
          as="label"
          mono
          styledLineHeight="1"
          textLight
          styledFontSize="inherit"
        >
          {distanceLabel}
        </Text>
        <div
          style={barStyle}
          className="tjs-legend__bar"
          css={{
            backgroundColor: theme.textLight,
            transition: "all 0.5s ease-in-out 0s"
          }}
        />
      </Box>
    ) : null;
  }
);

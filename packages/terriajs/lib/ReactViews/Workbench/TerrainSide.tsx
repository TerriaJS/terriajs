import { keyFromSelector } from "i18next";
import { observer } from "mobx-react";
import { FC } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "styled-components";
import Terria from "../../Models/Terria";
import Box from "../../Styled/Box";
import { RawButton } from "../../Styled/Button";
import Checkbox from "../../Styled/Checkbox/Checkbox";
import { Spacing } from "../../Styled/Spacing";
import { TextSpan } from "../../Styled/Text";
import {
  hasTerrain,
  setShowUnderground,
  setTerrainSide,
  terrainSide,
  type TerrainSide as TerrainSideChoice
} from "../../ViewModels/MapSettings";

const sides = {
  left: keyFromSelector(($) => $.settingPanel.terrain.left),
  both: keyFromSelector(($) => $.settingPanel.terrain.both),
  right: keyFromSelector(($) => $.settingPanel.terrain.right)
};

const TERRAIN_SIDES: readonly TerrainSideChoice[] = ["left", "both", "right"];

interface ITerrainSideProps {
  terria: Terria;
  spaced?: boolean;
  buttonProps: any;
  activeColor: string;
}

const TerrainSide: FC<ITerrainSideProps> = observer(
  (props: ITerrainSideProps) => {
    const { t } = useTranslation();
    const theme = useTheme();
    const { terria } = props;

    const showTerrainOnSide = (side: TerrainSideChoice, event: any) => {
      if (event) {
        event.stopPropagation();
      }
      setTerrainSide(terria, side);
    };

    const toggleShowUnderground = (event: any) => {
      event.stopPropagation();
      setShowUnderground(terria, terria.depthTestAgainstTerrainEnabled);
    };

    const isCesiumWithTerrain = hasTerrain(terria);

    const showUnderground =
      isCesiumWithTerrain && !terria.depthTestAgainstTerrainEnabled;

    const currentSide = terrainSide(terria);

    if (!isCesiumWithTerrain) return null;

    return (
      <Box padded column fullWidth>
        <TextSpan>{t(($) => $.settingPanel.terrain.sideLabel)}</TextSpan>
        <Spacing bottom={1} />
        <Box
          css={`
            ${props.spaced && `gap: 6px;`}
          `}
        >
          {TERRAIN_SIDES.map((side) => (
            <RawButton
              key={side}
              onClick={(evt: any) => showTerrainOnSide(side, evt)}
              css={`
                background: ${theme.overlay};
                padding: 14px 0;
                display: flex;
                align-items: center;
                justify-content: center;
                width: 100%;
                border: 1px solid
                  ${
                    side === currentSide
                      ? `rgba(255, 255, 255, 0.5)`
                      : `transparent`
                  };
                ${props.buttonProps && props.buttonProps.css}
                ${
                  props.activeColor &&
                  side === currentSide &&
                  `background-color: ${props.activeColor}`
                }
              `}
              {...props.buttonProps}
            >
              <TextSpan textLight small>
                {t(sides[side])}
              </TextSpan>
            </RawButton>
          ))}
        </Box>
        <Spacing bottom={1} />
        <Checkbox
          id="showUnderground"
          isChecked={showUnderground}
          title={t(($) => $.settingPanel.terrain.showUndergroundHelp)}
          onChange={toggleShowUnderground}
        >
          <TextSpan>
            {t(($) => $.settingPanel.terrain.showUnderground)}
          </TextSpan>
        </Checkbox>
      </Box>
    );
  }
);

TerrainSide.defaultProps = {
  spaced: true
};

export default TerrainSide;

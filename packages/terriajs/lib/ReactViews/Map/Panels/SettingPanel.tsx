import { keyFromSelector } from "i18next";
import { action } from "mobx";
import { observer } from "mobx-react";
import Slider from "rc-slider";
import {
  ChangeEvent,
  ComponentProps,
  FC,
  MouseEvent,
  Ref,
  useState
} from "react";
import { useTranslation, withTranslation } from "react-i18next";
import styled, { withTheme } from "styled-components";
import { isLowSpecQualityTier } from "../../../Core/QualityTier";
import MappableMixin from "../../../ModelMixins/MappableMixin";
import { BaseMapItem } from "../../../Models/BaseMaps/BaseMapsModel";
import ViewerMode, {
  MAP_VIEW_MODES,
  MapViewMode
} from "../../../Models/ViewerMode";
import Box from "../../../Styled/Box";
import Button, { RawButton } from "../../../Styled/Button";
import Checkbox from "../../../Styled/Checkbox";
import { GLYPHS, StyledIcon } from "../../../Styled/Icon";
import Spacing from "../../../Styled/Spacing";
import Text, { TextSpan } from "../../../Styled/Text";
import {
  baseMapName,
  baseMapNote,
  hasTerrain,
  mapViewMode,
  selectBaseMap,
  selectMapViewMode,
  setMapQuality,
  setShowUnderground,
  setTerrainSide,
  setUseNativeResolution,
  terrainSide,
  type TerrainSide
} from "../../../ViewModels/MapSettings";
import { useViewState } from "../../Context";
import { useRefForTerria } from "../../Hooks/useRefForTerria";
import MenuPanel from "../../StandardUserInterface/customizable/MenuPanel";
import Styles from "./setting-panel.scss";
import withControlledVisibility from "../../HOCs/withControlledVisibility";
import GroundTransparencySlider from "./GroundTransparencySlider";

const TERRAIN_SIDES: readonly TerrainSide[] = ["left", "both", "right"];

const sides = {
  left: keyFromSelector(($) => $.settingPanel.terrain.left),
  both: keyFromSelector(($) => $.settingPanel.terrain.both),
  right: keyFromSelector(($) => $.settingPanel.terrain.right)
};

const viewerModeLabels = {
  "3d": keyFromSelector(($) => $.settingPanel.viewerModeLabels.CesiumTerrain),
  "3dsmooth": keyFromSelector(
    ($) => $.settingPanel.viewerModeLabels.CesiumEllipsoid
  ),
  "2d": keyFromSelector(($) => $.settingPanel.viewerModeLabels.Leaflet)
} satisfies Record<MapViewMode, unknown>;

const SettingPanel: FC = observer(() => {
  const { t } = useTranslation();
  const viewState = useViewState();
  const { terria } = viewState;
  const settingButtonRef: Ref<HTMLButtonElement> = useRefForTerria(
    SETTING_PANEL_NAME,
    viewState
  );
  const [hoverBaseMap, setHoverBaseMap] = useState<
    MappableMixin.Instance | undefined
  >();

  const activeMap = hoverBaseMap ?? terria.mainViewer.baseMap;
  const activeMapName = activeMap ? baseMapName(activeMap) : "(None)";

  const onSelectBaseMap = (
    baseMap: MappableMixin.Instance,
    event: MouseEvent<HTMLButtonElement>
  ) => {
    event.stopPropagation();
    if (!MappableMixin.isMixedInto(baseMap)) return;
    selectBaseMap(terria, baseMap);
  };

  const mouseEnterBaseMap = (baseMap: BaseMapItem) => {
    setHoverBaseMap(baseMap.item);
  };

  const mouseLeaveBaseMap = () => {
    setHoverBaseMap(undefined);
  };

  const selectViewer = (
    viewer: MapViewMode,
    event: MouseEvent<HTMLButtonElement>
  ) => {
    event.stopPropagation();
    selectMapViewMode(terria, viewer);
  };

  const showTerrainOnSide = (
    side: TerrainSide,
    event: MouseEvent<HTMLButtonElement>
  ) => {
    event.stopPropagation();
    setTerrainSide(terria, side);
  };

  const toggleShowUnderground = (event: ChangeEvent<HTMLInputElement>) => {
    event.stopPropagation();
    setShowUnderground(terria, terria.depthTestAgainstTerrainEnabled);
  };

  const onBaseMaximumScreenSpaceErrorChange = (bmsse: number) => {
    setMapQuality(terria, bmsse);
  };

  const toggleUseNativeResolution = () => {
    setUseNativeResolution(terria, !terria.useNativeResolution);
  };

  const qualityLabels = {
    0: t(($) => $.settingPanel.qualityLabels.maximumPerformance),
    1: t(($) => $.settingPanel.qualityLabels.balancedPerformance),
    2: t(($) => $.settingPanel.qualityLabels.lowerPerformance)
  };

  const currentViewer = mapViewMode(terria);

  const useNativeResolution = terria.useNativeResolution;
  const nativeResolutionLabel = t(($) => $.settingPanel.nativeResolutionLabel, {
    resolution1: useNativeResolution
      ? t(($) => $.settingPanel.native)
      : t(($) => $.settingPanel.screen),

    resolution2: useNativeResolution
      ? t(($) => $.settingPanel.screen)
      : t(($) => $.settingPanel.native)
  });

  const dropdownTheme = {
    inner: Styles.dropdownInner,
    icon: "map"
  };

  const isCesiumWithTerrain = hasTerrain(terria);

  const showUnderground =
    !!isCesiumWithTerrain && !terria.depthTestAgainstTerrainEnabled;
  const showUndergroundHelp = t(
    ($) => $.settingPanel.terrain.showUndergroundHelp
  );

  const supportsSide = isCesiumWithTerrain;

  const currentSide = terrainSide(terria);

  const timelineStack = terria.timelineStack;

  const alwaysShowTimelineLabel = timelineStack.alwaysShowingTimeline
    ? t(($) => $.settingPanel.timeline.alwaysShowLabel)
    : t(($) => $.settingPanel.timeline.hideLabel);

  const baseMapStatusMessage = baseMapNote(terria);

  return (
    <MenuPanel
      theme={dropdownTheme}
      btnRef={settingButtonRef}
      btnTitle={t(($) => $.settingPanel.btnTitle)}
      btnText={t(($) => $.settingPanel.btnText)}
      viewState={viewState}
      smallScreen={viewState.useSmallScreenInterface}
      isOpen={viewState.settingsPanelIsVisible}
      onOpenChanged={action((isOpen: boolean) => {
        viewState.settingsPanelIsVisible = isOpen;
      })}
    >
      <Box paddedRatio={3} column>
        <Box paddedVertically={1}>
          <Text as="label">{t(($) => $.settingPanel.mapView)}</Text>
        </Box>
        <FlexGrid gap={1} elementsNo={3}>
          {MAP_VIEW_MODES.map((mode) => (
            <SettingsButton
              key={mode}
              isActive={mode === currentViewer}
              onClick={(event: any) => selectViewer(mode, event)}
            >
              <Text mini>{t(viewerModeLabels[mode])}</Text>
            </SettingsButton>
          ))}
        </FlexGrid>
        {!!isCesiumWithTerrain && (
          <>
            <Spacing bottom={2} />
            <Checkbox
              textProps={{ small: true }}
              id="showUnderground"
              title={showUndergroundHelp}
              isChecked={showUnderground}
              onChange={toggleShowUnderground}
            >
              <TextSpan>
                {t(($) => $.settingPanel.terrain.showUnderground)}
              </TextSpan>
            </Checkbox>
            <Spacing bottom={1} />
            <Text mini textLightDimmed>
              {showUndergroundHelp}
            </Text>
          </>
        )}
        <GroundTransparencySlider />
        {!!supportsSide && (
          <>
            <Spacing bottom={2} />
            <Box column>
              <Box paddedVertically={1}>
                <Text as="label">
                  {t(($) => $.settingPanel.terrain.sideLabel)}
                </Text>
              </Box>
              <FlexGrid gap={1} elementsNo={3}>
                {TERRAIN_SIDES.map((side) => (
                  <SettingsButton
                    key={side}
                    isActive={side === currentSide}
                    onClick={(event: any) => showTerrainOnSide(side, event)}
                  >
                    <Text mini>{t(sides[side])}</Text>
                  </SettingsButton>
                ))}
              </FlexGrid>
            </Box>
          </>
        )}
        <>
          <Spacing bottom={2} />
          <Box column>
            <Box paddedVertically={1}>
              <Text as="label">{t(($) => $.settingPanel.baseMap)}</Text>
            </Box>
            <Box paddedVertically={1}>
              <Text as="label" mini>
                {activeMapName}
              </Text>
            </Box>
            <FlexGrid gap={1} elementsNo={4}>
              {terria.baseMapsModel.baseMapItems.map((baseMap, i) => (
                <StyledBasemapButton
                  key={baseMap.item?.uniqueId}
                  isActive={baseMap.item === terria.mainViewer.baseMap}
                  onClick={(event) => onSelectBaseMap(baseMap.item, event)}
                  onMouseEnter={() => mouseEnterBaseMap(baseMap)}
                  onMouseLeave={mouseLeaveBaseMap}
                  onFocus={() => mouseEnterBaseMap(baseMap)}
                  data-test-id={`baseMap-${i}`}
                  data-current-basemap={
                    baseMap.item === terria.mainViewer.baseMap
                      ? true
                      : undefined
                  }
                >
                  {baseMap.item === terria.mainViewer.baseMap ? (
                    <Box position="absolute" topRight>
                      <StyledIcon
                        light
                        glyph={GLYPHS.selected}
                        styledWidth={"22px"}
                      />
                    </Box>
                  ) : null}
                  <StyledImage
                    fullWidth
                    alt={baseMap.item ? (baseMap.item as any).name : ""}
                    src={baseMap.image}
                  />
                </StyledBasemapButton>
              ))}
            </FlexGrid>
            {baseMapStatusMessage && (
              <BaseMapStatus>{baseMapStatusMessage}</BaseMapStatus>
            )}
          </Box>
        </>
        <>
          <Spacing bottom={2} />
          <Box column>
            <Box paddedVertically={1}>
              <Text as="label">{t(($) => $.settingPanel.timeline.title)}</Text>
            </Box>
            <Checkbox
              textProps={{ small: true }}
              id="alwaysShowTimeline"
              isChecked={timelineStack.alwaysShowingTimeline}
              title={alwaysShowTimelineLabel}
              onChange={() => {
                timelineStack.setAlwaysShowTimeline(
                  !timelineStack.alwaysShowingTimeline
                );
              }}
            >
              <TextSpan>
                {t(($) => $.settingPanel.timeline.alwaysShow)}
              </TextSpan>
            </Checkbox>
          </Box>
        </>
        {terria.mainViewer.viewerMode !== ViewerMode.Leaflet && (
          <>
            <Spacing bottom={2} />
            <Box column>
              <Box paddedVertically={1}>
                <Text as="label">
                  {t(($) => $.settingPanel.imageOptimisation)}
                </Text>
              </Box>
              <Checkbox
                textProps={{ small: true }}
                id="mapUseNativeResolution"
                isChecked={useNativeResolution}
                title={nativeResolutionLabel}
                onChange={() => toggleUseNativeResolution()}
              >
                <TextSpan>
                  {t(($) => $.settingPanel.nativeResolutionHeader)}
                </TextSpan>
              </Checkbox>
              <Spacing bottom={2} />
              <Box paddedVertically={1}>
                <Text as="label">{t(($) => $.settingPanel.mapQuality)}</Text>
              </Box>
              <Box verticalCenter>
                <Text mini>{t(($) => $.settingPanel.qualityLabel)}</Text>
                <Slider
                  min={1}
                  max={3}
                  step={0.1}
                  value={terria.baseMaximumScreenSpaceError}
                  onChange={(val) => onBaseMaximumScreenSpaceErrorChange(val)}
                  marks={{ 2: "" }}
                  aria-valuetext={qualityLabels}
                  css={`
                    margin: 0 10px;
                    margin-top: 5px;
                  `}
                />
                <Text mini>{t(($) => $.settingPanel.performanceLabel)}</Text>
              </Box>
              {isLowSpecQualityTier(terria.baseMaximumScreenSpaceError) && (
                <>
                  <Spacing bottom={1} />
                  <Text mini textLightDimmed>
                    {t(($) => $.settingPanel.lowPerformanceQualityNote)}
                  </Text>
                </>
              )}
            </Box>
          </>
        )}
      </Box>
    </MenuPanel>
  );
});

export const SETTING_PANEL_NAME = "MenuBarMapSettingsButton";
export default withTranslation()(
  withTheme(withControlledVisibility(SettingPanel) as React.ComponentType<any>)
);

type IFlexGrid = {
  gap: number;
  elementsNo: number;
};

const FlexGrid = styled(Box).attrs({ flexWrap: true })<IFlexGrid>`
  gap: ${(props) => props.gap * 5}px;
  > * {
    flex: ${(props) => `1 0 ${getCalcWidth(props.elementsNo, props.gap)}`};
    max-width: ${(props) => getCalcWidth(props.elementsNo, props.gap)};
  }
`;
const getCalcWidth = (elementsNo: number, gap: number) =>
  `calc(${100 / elementsNo}% - ${gap * 5}px)`;

type IButtonProps = {
  isActive: boolean;
};

const SettingsButton = styled(Button)<IButtonProps>`
  background-color: ${(props) => props.theme.overlay};
  border: 1px solid
    ${(props) => (props.isActive ? "rgba(255, 255, 255, 0.5)" : "transparent")};
`;

const StyledBasemapButton = styled(RawButton)<IButtonProps>`
  border-radius: 4px;
  position: relative;
  border: 2px solid
    ${(props) =>
      props.isActive ? props.theme.turquoiseBlue : "rgba(255, 255, 255, 0.5)"};
`;

const StyledImage = styled(Box).attrs({
  as: "img"
})<ComponentProps<"img">>`
  border-radius: inherit;
`;

const BaseMapStatus = styled(Text)`
  font-size: 11px;
  padding: ${(p) => p.theme.padding} 0;
`;

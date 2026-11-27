import { runInAction } from "mobx";
import { observer } from "mobx-react";
import Slider from "rc-slider";
import { FC } from "react";
import { useTranslation } from "react-i18next";
import ViewerMode from "../../../Models/ViewerMode";
import Box from "../../../Styled/Box";
import Spacing from "../../../Styled/Spacing";
import Text from "../../../Styled/Text";
import { useViewState } from "../../Context";

/**
 * Slider in the map settings panel for how see-through the 3D globe is near
 * the camera, so underground features show through the ground. It sets
 * `Terria.globeTranslucency`, independent of the basemap. Renders nothing in
 * 2D, or when the `disableBaseMapOpacityControl` config parameter is set.
 */
const GroundTransparencySlider: FC = observer(() => {
  const { t } = useTranslation();
  const { terria } = useViewState();

  if (
    terria.configParameters.disableBaseMapOpacityControl ||
    terria.mainViewer.viewerMode !== ViewerMode.Cesium
  ) {
    return null;
  }

  const changeTransparency = (transparency: number) => {
    runInAction(() => {
      terria.globeTranslucency = transparency / 100;
    });
  };

  return (
    <>
      <Spacing bottom={2} />
      <Box column>
        <Box paddedVertically={1}>
          <Text as="label">{t(($) => $.settingPanel.groundTransparency)}</Text>
        </Box>
        <Box verticalCenter>
          <Slider
            min={0}
            max={100}
            value={Math.round(terria.globeTranslucency * 100)}
            onChange={changeTransparency}
            css={`
              margin: 0 10px;
              margin-top: 5px;
            `}
          />
        </Box>
      </Box>
    </>
  );
});

export default GroundTransparencySlider;

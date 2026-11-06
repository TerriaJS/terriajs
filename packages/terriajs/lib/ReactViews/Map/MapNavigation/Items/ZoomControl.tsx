import { Component } from "react";
import { TFunction } from "i18next";
import { withTranslation, WithTranslation } from "react-i18next";
import styled, { DefaultTheme, withTheme } from "styled-components";
import Box from "../../../../Styled/Box";
import { RawButton } from "../../../../Styled/Button";
import Icon, { GLYPHS } from "../../../../Styled/Icon";
import Ul, { Li } from "../../../../Styled/List";
import Terria from "../../../../Models/Terria";
import {
  resetView,
  zoomIn,
  zoomOut
} from "../../../../ViewModels/MapNavigation/zoom";

interface PropTypes extends WithTranslation {
  terria: Terria;
  theme: DefaultTheme;
  t: TFunction;
}

export { ZOOM_CONTROL_ID } from "../../../../ViewModels/MapNavigation/zoom";

class ZoomControlBase extends Component<PropTypes> {
  static displayName = "ZoomControl";

  zoomIn() {
    zoomIn(this.props.terria);
  }

  zoomOut() {
    zoomOut(this.props.terria);
  }

  zoomReset() {
    resetView(this.props.terria);
  }

  render() {
    const { t } = this.props;
    return (
      <StyledZoomControl>
        <Ul
          column
          css={`
            padding: 0;
          `}
        >
          <Li>
            <RawButton
              type="button"
              onClick={this.zoomIn.bind(this)}
              title={t(($) => $.zoomControl.zoomIn)}
            >
              <Icon glyph={Icon.GLYPHS.zoomIn} />
            </RawButton>
          </Li>
          <Li>
            <RawButton
              type="button"
              onClick={this.zoomReset.bind(this)}
              title={t(($) => $.zoomControl.zoomReset)}
            >
              <Icon glyph={Icon.GLYPHS.zoomReset} />
            </RawButton>
          </Li>
          <Li>
            <RawButton
              type="button"
              onClick={this.zoomOut.bind(this)}
              title={t(($) => $.zoomControl.zoomOut)}
            >
              <Icon glyph={GLYPHS.zoomOut} />
            </RawButton>
          </Li>
        </Ul>
      </StyledZoomControl>
    );
  }
}

const StyledZoomControl = styled(Box).attrs((props) => ({
  backgroundColor: props.theme.dark,
  centered: true,
  column: true,
  styledWidth: "32px",
  styledMargin: "7px 0 0 0"
}))`
  border-radius: 100px;
  border: 1px solid ${(props) => props.theme.darkLighter};
  svg {
    height: 20px;
    width: 20px;
    fill: ${(props) => props.theme.grey};
  }
  ${Li} {
    margin: 5px 0;
  }
`;

export const ZoomControl = withTranslation()(withTheme(ZoomControlBase));

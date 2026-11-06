import Terria from "../../../../Models/Terria";
import ViewerMode from "../../../../Models/ViewerMode";
import { GLYPHS } from "../../../../Styled/Icon";
import MapNavigationItemController from "../../../../ViewModels/MapNavigation/MapNavigationItemController";
import { UserLocation } from "../../../../ViewModels/MapNavigation/UserLocation";

interface PropTypes {
  terria: Terria;
}

export class MyLocation extends MapNavigationItemController {
  static id = "my-location";
  static displayName = "MyLocation";
  readonly terria: Terria;
  readonly userLocation: UserLocation;

  constructor(props: PropTypes) {
    super();
    this.terria = props.terria;
    this.userLocation = new UserLocation(props.terria);
  }

  get glyph(): any {
    return GLYPHS.geolocationThick;
  }

  get viewerMode(): ViewerMode | undefined {
    return undefined;
  }

  handleClick() {
    this.userLocation.locate();
  }
}

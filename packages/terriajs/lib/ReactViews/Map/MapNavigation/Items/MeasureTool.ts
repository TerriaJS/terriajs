import Terria from "../../../../Models/Terria";
import ViewerMode from "../../../../Models/ViewerMode";
import { GLYPHS } from "../../../../Styled/Icon";
import MapNavigationItemController from "../../../../ViewModels/MapNavigation/MapNavigationItemController";
import { Measurement } from "../../../../ViewModels/MapNavigation/Measurement";

interface MeasureToolOptions {
  terria: Terria;
  onClose(): void;
  /** Let the user close the line into a shape to measure its area */
  measureArea?: boolean;
}

export class MeasureTool extends MapNavigationItemController {
  static id = "measure-tool";
  static displayName = "MeasureTool";

  readonly measurement: Measurement;
  onClose: () => void;

  constructor(props: MeasureToolOptions) {
    super();
    this.measurement = new Measurement(props.terria, {
      measureArea: props.measureArea
    });
    this.onClose = props.onClose;
  }

  get glyph(): any {
    return GLYPHS.measure;
  }

  get viewerMode(): ViewerMode | undefined {
    return undefined;
  }

  get active(): boolean {
    return !this.disabled && this.measurement.active;
  }

  /**
   * @overrides
   */
  deactivate() {
    this.measurement.stop();
  }

  /**
   * @overrides
   */
  activate() {
    this.measurement.start();
  }
}

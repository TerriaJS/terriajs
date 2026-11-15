import { action, computed, makeObservable } from "mobx";
import ViewerMode from "../../../../Models/ViewerMode";
import ViewState from "../../../../ReactViewModels/ViewState";
import Icon from "../../../../Styled/Icon";
import MapNavigationItemController from "../../../../ViewModels/MapNavigation/MapNavigationItemController";
import {
  SPLITTER_TOOL_ID,
  isSplitterDisabled,
  setSplitterShown
} from "../../../../ViewModels/MapNavigation/splitter";

export class ToggleSplitterController extends MapNavigationItemController {
  static id = SPLITTER_TOOL_ID;

  constructor(private viewState: ViewState) {
    super();
    makeObservable(this);
  }

  get glyph(): any {
    if (this.active) {
      return Icon.GLYPHS.splitterOn;
    }
    return Icon.GLYPHS.compare;
  }

  get viewerMode(): ViewerMode | undefined {
    return undefined;
  }

  @computed
  get visible() {
    return super.visible && this.viewState.terria.currentViewer.canShowSplitter;
  }

  @computed
  get disabled() {
    return isSplitterDisabled(this.viewState);
  }

  @computed
  get active(): boolean {
    return this.viewState.terria.showSplitter;
  }

  @action
  activate() {
    setSplitterShown(this.viewState.terria, true);
    super.activate();
  }

  @action
  deactivate() {
    setSplitterShown(this.viewState.terria, false);
    super.deactivate();
  }
}

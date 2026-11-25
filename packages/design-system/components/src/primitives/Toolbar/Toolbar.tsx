import type { ReactElement } from "react";
import { SeparatorContext } from "react-aria-components/Separator";
import { ToggleButtonGroupContext } from "react-aria-components/ToggleButtonGroup";
import {
  Toolbar as AriaToolbar,
  type ToolbarProps as AriaToolbarProps
} from "react-aria-components/Toolbar";
import { dataAttr } from "../../utils/dataAttr";
import "./Toolbar.css";

type ToolbarProps = AriaToolbarProps & {
  /** On a surface of its own, rounded and raised, as over a map */
  isAttached?: boolean;
};

// Controls in a row, or a column, that are one tab stop between them: arrow
// keys move between the controls. Its button groups and toggle button groups
// run its way and its separators across it, unless they say otherwise
const Toolbar = ({
  orientation = "horizontal",
  isAttached,
  ...props
}: ToolbarProps): ReactElement => (
  <ToggleButtonGroupContext.Provider value={{ orientation }}>
    <SeparatorContext.Provider
      value={{
        orientation: orientation === "horizontal" ? "vertical" : "horizontal"
      }}
    >
      <AriaToolbar
        {...props}
        orientation={orientation}
        data-tds="toolbar"
        data-tds-orientation={orientation}
        data-tds-attached={dataAttr(isAttached)}
      />
    </SeparatorContext.Provider>
  </ToggleButtonGroupContext.Provider>
);

Toolbar.displayName = "Toolbar";

export { Toolbar };
export type { ToolbarProps };

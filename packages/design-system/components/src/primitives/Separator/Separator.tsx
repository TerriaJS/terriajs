import { useSlottedContext } from "react-aria-components/slots";
import {
  Separator as AriaSeparator,
  SeparatorContext,
  type SeparatorProps as AriaSeparatorProps
} from "react-aria-components/Separator";
import "./Separator.css";

type SeparatorVariant = "primary" | "secondary" | "tertiary";

type SeparatorProps = AriaSeparatorProps & {
  variant?: SeparatorVariant;
};

const Separator = ({
  orientation: ownOrientation,
  variant = "primary",
  ...props
}: SeparatorProps): React.ReactElement => {
  // Across a toolbar, which says so through React Aria's context
  const racContext = useSlottedContext(SeparatorContext);
  const orientation = ownOrientation ?? racContext?.orientation ?? "horizontal";
  return (
    <AriaSeparator
      {...props}
      orientation={orientation}
      data-orientation={orientation}
      data-tds="separator"
      data-tds-variant={variant}
    />
  );
};

Separator.displayName = "Separator";

export { Separator };
export type { SeparatorVariant, SeparatorProps };

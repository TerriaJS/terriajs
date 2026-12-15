import { forwardRef, useContext } from "react";
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps
} from "react-aria-components/Button";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import { dataAttr } from "../../utils/dataAttr";
import "./Button.css";
import { ButtonGroupContext } from "../ButtonGroup/ButtonGroupContext";
import { Spinner } from "../Spinner";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "tertiary"
  | "outline"
  | "ghost"
  | "danger"
  | "danger-soft";
type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isIconOnly?: boolean;
  fullWidth?: boolean;
  pendingLabel?: string;
  "aria-keyshortcuts"?: string;
} & AriaButtonProps;

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant: variantProp,
      size: sizeProp,
      isDisabled: isDisabledProp,
      fullWidth: fullWidthProp,
      isIconOnly,
      pendingLabel,
      children,
      "aria-keyshortcuts": keyShortcuts,
      render,
      ...props
    },
    ref
  ) => {
    // Inside a ButtonGroup, unset props come from the group
    const group = useContext(ButtonGroupContext);
    const variant = variantProp ?? group?.variant ?? "primary";
    const size = sizeProp ?? group?.size ?? "md";
    const fullWidth = fullWidthProp ?? group?.fullWidth;

    return (
      <AriaButton
        ref={ref}
        {...props}
        // React Aria leaves aria-keyshortcuts off its button, so it goes on
        // the element it renders
        render={(domProps, renderProps) => {
          const withShortcuts = {
            ...domProps,
            "aria-keyshortcuts": keyShortcuts
          };
          return render ? (
            render(withShortcuts, renderProps)
          ) : (
            <button {...withShortcuts} />
          );
        }}
        isDisabled={isDisabledProp ?? group?.isDisabled}
        data-tds="button"
        data-tds-variant={variant}
        data-tds-size={size}
        data-tds-icon-only={dataAttr(isIconOnly)}
        data-tds-full-width={dataAttr(fullWidth)}
      >
        {composeRenderProps(children, (children, { isPending }) => (
          <>
            <span
              data-tds="button-label"
              aria-hidden={isPending && !!pendingLabel}
            >
              {children}
            </span>
            {isPending && (
              <span data-tds="button-loader">
                <Spinner aria-label={pendingLabel} color="current" size="sm" />
              </span>
            )}
          </>
        ))}
      </AriaButton>
    );
  }
);

Button.displayName = "Button";

export { Button };
export type { ButtonVariant, ButtonSize, ButtonProps };

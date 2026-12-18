import { useRef, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { UNSAFE_PortalProvider } from "react-aria/PortalProvider";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import {
  Dialog as AriaDialog,
  DialogTrigger as AriaModalTrigger,
  type DialogProps as AriaDialogProps,
  type DialogTriggerProps as AriaDialogTriggerProps
} from "react-aria-components/Dialog";
import {
  Heading as AriaHeading,
  type HeadingProps as AriaHeadingProps
} from "react-aria-components/Heading";
import {
  Modal as AriaModal,
  ModalOverlay as AriaModalOverlay,
  type ModalOverlayProps as AriaModalOverlayProps
} from "react-aria-components/Modal";
import { ButtonGroupContext } from "../ButtonGroup/ButtonGroupContext";
import { CloseButton, type CloseButtonProps } from "../CloseButton";
import { Separator, type SeparatorProps } from "../Separator";
import "./Modal.css";

type ModalProps = AriaDialogTriggerProps;

const ModalRoot = (props: ModalProps): React.ReactElement => {
  return <AriaModalTrigger {...props} />;
};

ModalRoot.displayName = "Modal";

type ModalBackdropVariant = "opaque" | "blur" | "transparent";

type ModalBackdropProps = AriaModalOverlayProps & {
  variant?: ModalBackdropVariant;
};

// Pressing outside the dialog closes it, unless isDismissable is false
const ModalBackdrop = ({
  isDismissable = true,
  variant = "opaque",
  ...props
}: ModalBackdropProps): React.ReactElement => {
  return (
    <AriaModalOverlay
      {...props}
      isDismissable={isDismissable}
      data-tds="modal-backdrop"
      data-tds-variant={variant}
    />
  );
};

ModalBackdrop.displayName = "Modal.Backdrop";

type ModalSize = "xs" | "sm" | "md" | "lg" | "cover" | "full";
// auto: a bottom sheet on phones, centred on wider screens
type ModalPlacement = "auto" | "center" | "top" | "bottom";
type ModalScroll = "inside" | "outside";

type ModalContainerProps = Omit<
  AriaModalOverlayProps,
  "isDismissable" | "isKeyboardDismissDisabled"
> & {
  size?: ModalSize;
  placement?: ModalPlacement;
  scroll?: ModalScroll;
};

// Overlays opened inside it, such as tooltips, render into its layer: React
// Aria makes what's outside a modal inert, so on the page they couldn't be
// hovered
const ModalContainer = ({
  size = "sm",
  placement = "center",
  scroll = "inside",
  children,
  ...props
}: ModalContainerProps): React.ReactElement => {
  const layerRef = useRef<HTMLDivElement>(null);

  return (
    <ButtonGroupContext.Provider value={null}>
      <UNSAFE_PortalProvider getContainer={() => layerRef.current}>
        <AriaModal
          {...props}
          data-tds="modal-container"
          data-tds-size={size}
          data-tds-placement={placement}
          data-tds-scroll={scroll}
        >
          {composeRenderProps(children, (content) => (
            <>
              {content}
              <div ref={layerRef} data-tds="modal-layer" />
            </>
          ))}
        </AriaModal>
      </UNSAFE_PortalProvider>
    </ButtonGroupContext.Provider>
  );
};

ModalContainer.displayName = "Modal.Container";

type ModalDialogProps = AriaDialogProps;

const ModalDialog = (props: ModalDialogProps): React.ReactElement => {
  return <AriaDialog {...props} data-tds="modal-dialog" />;
};

ModalDialog.displayName = "Modal.Dialog";

type ModalCloseTriggerProps = CloseButtonProps;

// slot="close" lets the dialog close itself when this is pressed
const ModalCloseTrigger = (
  props: ModalCloseTriggerProps
): React.ReactElement => {
  return <CloseButton slot="close" {...props} />;
};

ModalCloseTrigger.displayName = "Modal.CloseTrigger";

type ModalHeaderProps = ComponentPropsWithoutRef<"div">;

const ModalHeader = (props: ModalHeaderProps): React.ReactElement => {
  return <div {...props} data-tds="modal-header" />;
};

ModalHeader.displayName = "Modal.Header";

type ModalIconProps = ComponentPropsWithoutRef<"span">;

const ModalIcon = (props: ModalIconProps): React.ReactElement => {
  return <span aria-hidden {...props} data-tds="modal-icon" />;
};

ModalIcon.displayName = "Modal.Icon";

type ModalHeadingProps = AriaHeadingProps & { children: ReactNode };

const ModalHeading = (props: ModalHeadingProps): React.ReactElement => {
  return <AriaHeading slot="title" {...props} data-tds="modal-heading" />;
};

ModalHeading.displayName = "Modal.Heading";

type ModalDividerProps = SeparatorProps;
const ModalDivider = (props: ModalDividerProps): React.ReactElement => {
  return <Separator variant="secondary" {...props} />;
};

ModalDivider.displayName = "Modal.Divider";

type ModalBodyProps = ComponentPropsWithoutRef<"div">;

const ModalBody = (props: ModalBodyProps): React.ReactElement => {
  return <div {...props} data-tds="modal-body" />;
};

ModalBody.displayName = "Modal.Body";

type ModalFooterProps = ComponentPropsWithoutRef<"div">;

const ModalFooter = (props: ModalFooterProps): React.ReactElement => {
  return <div {...props} data-tds="modal-footer" />;
};

ModalFooter.displayName = "Modal.Footer";

export {
  ModalRoot,
  ModalBackdrop,
  ModalContainer,
  ModalDialog,
  ModalCloseTrigger,
  ModalHeader,
  ModalIcon,
  ModalHeading,
  ModalDivider,
  ModalBody,
  ModalFooter
};
export type {
  ModalProps,
  ModalBackdropVariant,
  ModalBackdropProps,
  ModalSize,
  ModalPlacement,
  ModalScroll,
  ModalContainerProps,
  ModalDialogProps,
  ModalCloseTriggerProps,
  ModalHeaderProps,
  ModalIconProps,
  ModalHeadingProps,
  ModalDividerProps,
  ModalBodyProps,
  ModalFooterProps
};

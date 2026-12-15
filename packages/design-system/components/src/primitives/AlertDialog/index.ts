import {
  AlertDialogBackdrop,
  AlertDialogBody,
  AlertDialogCloseTrigger,
  AlertDialogContainer,
  AlertDialogDialog,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogDivider,
  AlertDialogIcon,
  AlertDialogRoot
} from "./AlertDialog";

// Compound component, assembled here so AlertDialog.tsx only exports components
export const AlertDialog = Object.assign(AlertDialogRoot, {
  Root: AlertDialogRoot,
  Backdrop: AlertDialogBackdrop,
  Container: AlertDialogContainer,
  Dialog: AlertDialogDialog,
  CloseTrigger: AlertDialogCloseTrigger,
  Header: AlertDialogHeader,
  Icon: AlertDialogIcon,
  Heading: AlertDialogHeading,
  Divider: AlertDialogDivider,
  Body: AlertDialogBody,
  Footer: AlertDialogFooter
});

export {
  AlertDialogBackdrop,
  AlertDialogBody,
  AlertDialogCloseTrigger,
  AlertDialogContainer,
  AlertDialogDialog,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogDivider,
  AlertDialogIcon,
  AlertDialogRoot
};
export type {
  AlertDialogBackdropProps,
  AlertDialogBackdropVariant,
  AlertDialogBodyProps,
  AlertDialogCloseTriggerProps,
  AlertDialogContainerProps,
  AlertDialogDialogProps,
  AlertDialogFooterProps,
  AlertDialogHeaderProps,
  AlertDialogHeadingProps,
  AlertDialogIconProps,
  AlertDialogPlacement,
  AlertDialogProps,
  AlertDialogDividerProps,
  AlertDialogScroll,
  AlertDialogSize
} from "./AlertDialog";

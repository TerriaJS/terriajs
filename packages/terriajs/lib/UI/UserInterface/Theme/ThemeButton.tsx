import { Button } from "@terria/design-system";
import { clsx } from "clsx";
import { useState, type ReactElement } from "react";
import { useTranslation } from "react-i18next";

type ThemeButtonProps = {
  className?: string;
};

/**
 * Switches the page between the light and dark themes. A placeholder, for
 * designers to test the UI visually in both themes, until the design has a
 * place for the choice. On the page's root, so dialogs and popovers, outside
 * the UI, switch too
 */
const ThemeButton = ({ className }: ThemeButtonProps): ReactElement => {
  const { t } = useTranslation();
  const [isDark, setIsDark] = useState(false);

  return (
    <Button
      variant="secondary"
      onPress={() => {
        document.documentElement.dataset.theme = isDark ? "light" : "dark";
        setIsDark(!isDark);
      }}
      className={clsx("tjs-theme-button", className)}
    >
      {isDark ? t(($) => $.menuBar.lightTheme) : t(($) => $.menuBar.darkTheme)}
    </Button>
  );
};

export { ThemeButton };
export type { ThemeButtonProps };

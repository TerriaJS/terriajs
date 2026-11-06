import { Button } from "@terria/design-system";
import { LocationIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { useState, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import { UserLocation } from "../../../ViewModels/MapNavigation/UserLocation";

type MyLocationButtonProps = {
  className?: string;
};

/** Finds the user, zooms the map to them and marks them on it */
const MyLocationButton = ({
  className
}: MyLocationButtonProps): ReactElement => {
  const { terria } = useViewState();
  const { t } = useTranslation();
  const [userLocation] = useState(() => new UserLocation(terria));

  return (
    <Button
      isIconOnly
      variant="secondary"
      aria-label={t(($) => $.location.centreMap)}
      onPress={() => userLocation.locate()}
      className={clsx("tjs-my-location-button", className)}
    >
      <LocationIcon size={16} aria-hidden />
    </Button>
  );
};

export { MyLocationButton };
export type { MyLocationButtonProps };

import { FC } from "react";
import GlobeOrMap from "../../../../Models/GlobeOrMap";
import parseCustomHtmlToReact from "../../../Custom/parseCustomHtmlToReact";

interface IMapCreditLogoProps {
  currentViewer: GlobeOrMap;
}

export const MapCreditLogo: FC<IMapCreditLogoProps> = ({ currentViewer }) => {
  const logo = currentViewer.creditLogo;
  if (!logo) {
    return null;
  }
  return (
    <>
      {parseCustomHtmlToReact(logo, {
        disableExternalLinkIcon: currentViewer.type === "Cesium"
      })}
    </>
  );
};

import type { ForwardRefExoticComponent, RefAttributes, SVGProps } from "react";
import type { IconSize } from "./iconSize";

export type IconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  /**
   * One of the design system's icon sizes, where the icon needs its own.
   * Without one, it takes the size the component around it sets, or 24px
   */
  size?: IconSize;
};

// Any icon component
export type Icon = ForwardRefExoticComponent<
  IconProps & RefAttributes<SVGSVGElement>
>;

import type { SVGProps } from "react";

/** Icons are decorative by default (aria-hidden). Pass aria-label + role="img" for a meaningful icon. */
export type IconProps = Omit<SVGProps<SVGSVGElement>, "width" | "height"> & {
  /** Width and height in px. Defaults to the size exported from Figma. */
  size?: number;
};

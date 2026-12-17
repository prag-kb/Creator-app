import type { ComponentType, SVGProps } from "react";
import AppleLogoSvg from "@public/apple_logo.svg";
import ArrowLeftSvg from "@public/arrow_left.svg";
import BackIconSvg from "@public/back_icon.svg";
import DeviceMobileSvg from "@public/DeviceMobile.svg";
import GoogleLogoSvg from "@public/g_logo.svg";
import PasswordVisibilityToggleSvg from "@public/Password Visibility Toggle.svg";

/**
 * The only entry point for icons. Each one is a Figma SVG export in /public, turned into a
 * React component by SVGR (see next.config.ts). Size defaults to the Figma export; pass
 * width / height to change it. Single-colour icons follow the text colour (currentColor).
 */
export type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

export const AppleLogo = AppleLogoSvg as IconComponent;
/** TEMPORARY file: replace public/arrow_left.svg with the Figma export of the "←" arrow. */
export const ArrowLeft = ArrowLeftSvg as IconComponent;
/** "««" — exits the auth modal. */
export const CaretDoubleLeft = BackIconSvg as IconComponent;
export const DeviceMobile = DeviceMobileSvg as IconComponent;
export const Eye = PasswordVisibilityToggleSvg as IconComponent;
export const GoogleLogo = GoogleLogoSvg as IconComponent;

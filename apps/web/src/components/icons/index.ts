import type { ComponentType, SVGProps } from "react";
import AppleLogoSvg from "@public/apple_logo.svg";
import ArrowLeftSvg from "@public/arrow_left.svg";
import AvatarUploadSvg from "@public/Avatar Upload.svg";
import BigZoomSvg from "@public/big_zoom.svg";
import SmallZoomSvg from "@public/small_zoom.svg";
import BackIconSvg from "@public/back_icon.svg";
import DeviceMobileSvg from "@public/DeviceMobile.svg";
import EnvelopeSvg from "@public/Envelope.svg";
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
/** 90×90 empty avatar with the "+" badge (3f). The badge follows the text colour. */
export const AvatarUpload = AvatarUploadSvg as IconComponent;
/** Crop photo zoom slider: small image (zoom out end, 16×16) and big image (zoom in end, 20×20). */
export const SmallZoom = SmallZoomSvg as IconComponent;
export const BigZoom = BigZoomSvg as IconComponent;
/** "««" — exits the auth modal. */
export const CaretDoubleLeft = BackIconSvg as IconComponent;
export const DeviceMobile = DeviceMobileSvg as IconComponent;
/** "Use Email" on 3a-phone. */
export const Envelope = EnvelopeSvg as IconComponent;
export const Eye = PasswordVisibilityToggleSvg as IconComponent;
export const GoogleLogo = GoogleLogoSvg as IconComponent;

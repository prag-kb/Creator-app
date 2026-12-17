import type { ComponentType, SVGProps } from "react";
import AppleLogoSvg from "@public/apple_logo.svg";
import ArrowLeftSvg from "@public/arrow_left.svg";
import AvatarUploadSvg from "@public/Avatar Upload.svg";
import BigZoomSvg from "@public/big_zoom.svg";
import ChevronDownSvg from "@public/chevron_down.svg";
import CreditCardSvg from "@public/CreditCard.svg";
import EventDotSvg from "@public/event_icon.svg";
import ImagePlaceholderSvg from "@public/image_placeholder.svg";
import LinkSimpleSvg from "@public/LinkSimple.svg";
import NavIconSvg from "@public/nav_icon.svg";
import PinSvg from "@public/pin.svg";
import VerificationBadgeSvg from "@public/verification_badge.svg";
import WarningSvg from "@public/warning.svg";
import SmallZoomSvg from "@public/small_zoom.svg";
import BackIconSvg from "@public/back_icon.svg";
import DeviceMobileSvg from "@public/DeviceMobile.svg";
import EnvelopeSvg from "@public/Envelope.svg";
import GoogleLogoSvg from "@public/g_logo.svg";
import PasswordVisibilityToggleSvg from "@public/Password Visibility Toggle.svg";

/**
 * The only entry point for icons. Each one is a Figma SVG export in /public (user exports in the
 * root; icons exported straight from Assignment.fig in /public/icons, added here when a screen
 * needs them), turned into a
 * React component by SVGR (see next.config.ts). Size defaults to the Figma export; pass
 * width / height to change it. Single-colour icons follow the text colour (currentColor).
 */
export type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

export const AppleLogo = AppleLogoSvg as IconComponent;
/** "←" back arrow: Figma Icon/ArrowLeft, exported from Assignment.fig. */
export const ArrowLeft = ArrowLeftSvg as IconComponent;
/** 90×90 empty avatar with the "+" badge (3f). The badge follows the text colour. */
export const AvatarUpload = AvatarUploadSvg as IconComponent;
/** Crop photo zoom slider: small image (zoom out end, 16×16) and big image (zoom in end, 20×20). */
export const SmallZoom = SmallZoomSvg as IconComponent;
export const BigZoom = BigZoomSvg as IconComponent;
/* 3g creator-site preview + "Make it yours" feature list. */
export const ChevronDown = ChevronDownSvg as IconComponent;
export const CreditCard = CreditCardSvg as IconComponent;
/** Red "live" dot in the Upcoming Event pill (keeps its red). */
export const EventDot = EventDotSvg as IconComponent;
export const ImagePlaceholder = ImagePlaceholderSvg as IconComponent;
export const LinkSimple = LinkSimpleSvg as IconComponent;
/** Square icon to the right of "Join" in the creator site's top bar. */
export const NavIcon = NavIconSvg as IconComponent;
export const Pin = PinSvg as IconComponent;
export const VerificationBadge = VerificationBadgeSvg as IconComponent;
/** "⚠" in error messages and the Upload failed state. */
export const Warning = WarningSvg as IconComponent;
/** "««" — exits the auth modal. */
export const CaretDoubleLeft = BackIconSvg as IconComponent;
export const DeviceMobile = DeviceMobileSvg as IconComponent;
/** "Use Email" on 3a-phone. */
export const Envelope = EnvelopeSvg as IconComponent;
export const Eye = PasswordVisibilityToggleSvg as IconComponent;
export const GoogleLogo = GoogleLogoSvg as IconComponent;

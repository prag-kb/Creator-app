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
import BookOpenSvg from "@public/BookOpen.svg";
import CalendarSvg from "@public/Calendar.svg";
import ChartBarSvg from "@public/ChartBar.svg";
import ChatCircleDotsSvg from "@public/ChatCircleDots.svg";
import HandshakeSvg from "@public/Handshake.svg";
import HouseSvg from "@public/House.svg";
import ImagesSvg from "@public/Images.svg";
import LightningSvg from "@public/Lightning.svg";
import WalletSvg from "@public/Wallet.svg";
import UpDownSvg from "@public/up_down.svg";
import ArrowUpRightSvg from "@public/icons/ArrowUpRight.svg";
import BellSvg from "@public/icons/Bell.svg";
import BroadcastSvg from "@public/icons/Broadcast.svg";
import CaretLeftSvg from "@public/icons/CaretLeft.svg";
import CaretRightSvg from "@public/icons/CaretRight.svg";
import CheckSvg from "@public/icons/Check.svg";
import ClockSvg from "@public/icons/Clock.svg";
import CurrencyCircleDollarSvg from "@public/icons/CurrencyCircleDollar.svg";
import GlobeSvg from "@public/icons/Globe.svg";
import LockSvg from "@public/icons/Lock.svg";
import PaperPlaneTiltSvg from "@public/icons/PaperPlaneTilt.svg";
import PhoneSvg from "@public/icons/Phone.svg";
import PlaySvg from "@public/icons/Play.svg";
import ShieldSvg from "@public/icons/Shield.svg";
import SparkleSvg from "@public/icons/Sparkle.svg";
import TrendUpSvg from "@public/icons/TrendUp.svg";
import VideoCameraSvg from "@public/icons/VideoCamera.svg";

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

export const BookOpen = BookOpenSvg as IconComponent;
export const Calendar = CalendarSvg as IconComponent;
export const ChartBar = ChartBarSvg as IconComponent;
export const ChatCircleDots = ChatCircleDotsSvg as IconComponent;
export const Handshake = HandshakeSvg as IconComponent;
export const House = HouseSvg as IconComponent;
export const Images = ImagesSvg as IconComponent;
export const Lightning = LightningSvg as IconComponent;
export const Wallet = WalletSvg as IconComponent;
/** Stacked up / down carets (16×33) on the sidebar's account block. */
export const UpDown = UpDownSvg as IconComponent;
export const ArrowUpRight = ArrowUpRightSvg as IconComponent;
export const Bell = BellSvg as IconComponent;
export const CaretLeft = CaretLeftSvg as IconComponent;
export const CaretRight = CaretRightSvg as IconComponent;
export const Check = CheckSvg as IconComponent;
export const Clock = ClockSvg as IconComponent;
export const CurrencyCircleDollar = CurrencyCircleDollarSvg as IconComponent;
export const Globe = GlobeSvg as IconComponent;
export const Lock = LockSvg as IconComponent;
export const PaperPlaneTilt = PaperPlaneTiltSvg as IconComponent;
export const Phone = PhoneSvg as IconComponent;
export const Play = PlaySvg as IconComponent;
export const Shield = ShieldSvg as IconComponent;
export const Sparkle = SparkleSvg as IconComponent;
export const VideoCamera = VideoCameraSvg as IconComponent;
/** C1 stats cards: "Icon/ Broadcast" (violet tile) and "Icon/ TrendUp" ("+12 from last week"). */
export const Broadcast = BroadcastSvg as IconComponent;
export const TrendUp = TrendUpSvg as IconComponent;

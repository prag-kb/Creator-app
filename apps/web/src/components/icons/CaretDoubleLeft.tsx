import type { IconProps } from "./types";

/** Figma export: back_icon.svg (17×8, "««"). Used for the button that exits the auth modal. */
export function CaretDoubleLeft({ size = 17, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={(size * 8) / 17}
      viewBox="0 0 17 8"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path
        d="M3.91198 7.84937H2.58243L4.44651e-05 4.01414V3.8863H1.45743L3.91198 7.84937ZM3.91198 -6.67572e-05L1.45743 3.963H4.44651e-05V3.83516L2.58243 -6.67572e-05H3.91198ZM7.1847 7.84937H5.85516L3.27277 4.01414V3.8863H4.73016L7.1847 7.84937ZM7.1847 -6.67572e-05L4.73016 3.963H3.27277V3.83516L5.85516 -6.67572e-05H7.1847ZM13.6327 7.84937H12.3031L9.72075 4.01414V3.8863H11.1781L13.6327 7.84937ZM13.6327 -6.67572e-05L11.1781 3.963H9.72075V3.83516L12.3031 -6.67572e-05H13.6327ZM16.9054 7.84937H15.5759L12.9935 4.01414V3.8863H14.4509L16.9054 7.84937ZM16.9054 -6.67572e-05L14.4509 3.963H12.9935V3.83516L15.5759 -6.67572e-05H16.9054Z"
        fill="currentColor"
      />
    </svg>
  );
}

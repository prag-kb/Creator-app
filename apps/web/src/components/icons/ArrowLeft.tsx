import type { IconProps } from "./types";

/**
 * TEMPORARY stand-in for the "←" back arrow at the top of 3b.
 * Replace the path with the Figma export when it arrives; the name and props stay the same.
 */
export function ArrowLeft({ size = 16, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path
        d="M13.5 8H2.5M2.5 8L7 3.5M2.5 8L7 12.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

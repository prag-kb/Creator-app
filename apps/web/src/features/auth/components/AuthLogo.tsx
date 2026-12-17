/**
 * 72×72 round logo slot at the top of the auth card. Until the creator uploads an image
 * (a later step), it shows Figma's empty-image checkerboard.
 */
export function AuthLogo() {
  return (
    <div
      role="img"
      aria-label="Logo placeholder"
      className="size-[72px] shrink-0 rounded-full border border-border-default bg-[conic-gradient(#ececef_25%,#ffffff_0_50%,#ececef_0_75%,#ffffff_0)] bg-size-[12px_12px]"
    />
  );
}

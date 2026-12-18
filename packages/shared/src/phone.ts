/** "+91 98765 43210" (the phoneFormSchema output) to "+919876543210". */
export function toE164(display: string): string {
  const digits = display.replace(/[\s-]/g, "");
  const local = digits.slice(-10);
  return `+91${local}`;
}

/** "+919876543210" to "+91 98765 43210". */
export function toDisplay(e164: string): string {
  const local = e164.replace(/[\s-]/g, "").slice(-10);
  return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
}

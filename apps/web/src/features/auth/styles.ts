import { primaryButtonClass, textButtonClass } from "@/styles/classes";

/** Class strings shared by the auth steps. */

/** Full-width dark primary button. Same as every other feature's. */
export const authPrimaryButtonClass = primaryButtonClass;

/** Small text-only action (Edit, Forgot password?). */
export const authTextButtonClass = textButtonClass;

/** Text input inside the auth card: 56 tall, 16px text (also stops iOS zooming on focus). */
export const authInputClass = "h-14 w-full px-4 text-base sm:text-base";

"use client";

import { InputOTP, REGEXP_ONLY_DIGITS, type InputOTPProps } from "@heroui/react";

/**
 * HeroUI InputOTP (built on the `input-otp` package: paste, auto-advance, SMS autofill), passed through:
 *   <PmInputOTP maxLength={6}><PmInputOTP.Group><PmInputOTP.Slot index={0} />…</PmInputOTP.Group></PmInputOTP>
 */
export const PmInputOTP = InputOTP;
export type PmInputOTPProps = InputOTPProps;
/** Pattern that only lets digits in. */
export const PM_OTP_DIGITS_ONLY = REGEXP_ONLY_DIGITS;

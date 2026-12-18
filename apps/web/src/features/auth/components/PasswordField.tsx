"use client";

import { useState, type ReactNode } from "react";
import { PmButton, PmFieldError, PmInput, PmTextField } from "@/components/ui";
import { ErrorText } from "@/components/shared/ErrorText";
import { Eye } from "@/components/icons";
import { authInputClass } from "@/styles/auth";
import { PASSWORD_MAX_LENGTH } from "@/schemas/auth";

type PasswordFieldProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: "current-password" | "new-password";
  /** Fires when focus leaves the field (3c starts showing its error after this). */
  onBlur?: () => void;
  /** Shown under the field (e.g. the PmDescription hint on 3c). */
  children?: ReactNode;
  error?: string | null;
};

/** 56-tall password input with the Figma eye toggle (show / hide). */
export function PasswordField({
  value,
  onChange,
  placeholder,
  autoComplete,
  onBlur,
  children,
  error = null,
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <PmTextField
      aria-label="Password"
      name="password"
      type={isVisible ? "text" : "password"}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      isInvalid={error !== null}
      validationBehavior="aria"
      className="flex flex-col gap-0"
    >
      <div className="relative">
        <PmInput
          autoFocus
          maxLength={PASSWORD_MAX_LENGTH}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className={`${authInputClass} pr-14`}
        />
        <PmButton
          isIconOnly
          variant="ghost"
          aria-label={isVisible ? "Hide password" : "Show password"}
          aria-pressed={isVisible}
          onPress={() => setIsVisible((visible) => !visible)}
          className="absolute top-1/2 right-2 size-10 min-w-0 -translate-y-1/2 rounded-lg text-text-primary [--button-bg-hover:var(--color-surface-chip)] md:size-10"
        >
          <Eye />
        </PmButton>
      </div>
      {children}
      <PmFieldError className="mt-2">{error && <ErrorText>{error}</ErrorText>}</PmFieldError>
    </PmTextField>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { logIn, lookupAccount, registerAccount } from "@/api/authApi";
import { getMe } from "@/api/onboardingApi";

// The API sends back a short code. This turns it into words for the user.
const errorMessages: Record<string, string> = {
  VALIDATION_FAILED: "Please check what you typed.",
  INCORRECT_PASSWORD: "Incorrect password. Please try again.",
  RATE_LIMITED: "Too many tries. Please wait a minute.",
};

const inputStyle = "h-14 w-full rounded-xl border border-border-default px-4 text-base";

export function SignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState("email"); // "email", "login" or "signup"
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setError("");
    setLoading(true);

    try {
      // First click: check if this email already has an account.
      if (step === "email") {
        const account = await lookupAccount(email);
        setStep(account.exists ? "login" : "signup");
        setLoading(false);
        return;
      }

      // Second click: log in or create the account.
      if (step === "login") await logIn({ email, password });
      if (step === "signup") await registerAccount({ email, password });

      const me = await getMe();
      router.push(me.profile ? "/bookings" : "/onboarding/profile");
    } catch (err) {
      const code = (err as Error).message;
      setError(errorMessages[code] ?? "Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  function changeEmail(newEmail: string) {
    setEmail(newEmail);
    setPassword("");
    setError("");
    setStep("email"); // a new email needs a new check
  }

  let buttonText = "Continue with email";
  if (step === "login") buttonText = "Log In";
  if (step === "signup") buttonText = "Create Account";

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        handleSubmit();
      }}
    >
      <label htmlFor="email" className="font-semibold">
        Email
      </label>
      <input
        id="email"
        type="email"
        required
        disabled={loading}
        autoComplete="email"
        placeholder="you@email.com"
        value={email}
        onChange={(event) => changeEmail(event.target.value)}
        className={inputStyle}
      />

      {step !== "email" && (
        <input
          type="password"
          aria-label="Password"
          required
          autoFocus
          maxLength={16}
          autoComplete={step === "login" ? "current-password" : "new-password"}
          placeholder={step === "login" ? "Enter your password" : "Create a password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={inputStyle}
        />
      )}

      {step === "signup" && (
        <p className="text-sm text-cocoa-muted">
          Use 8 to 16 characters with a letter, a number and a symbol.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-text-error">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="h-14 cursor-pointer rounded-xl bg-cocoa font-semibold text-white disabled:opacity-60"
      >
        {loading ? "Please wait..." : buttonText}
      </button>

      {step === "email" && (
        <p className="text-sm text-cocoa-muted">New here? The same button creates your account.</p>
      )}
    </form>
  );
}

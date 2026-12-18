/** Every app route in one place, so links and redirects can't drift apart. */
export const ROUTES = {
  home: "/",
  /** 3f — Complete your profile (after Log In, Create Account or OTP verify). */
  onboardingProfile: "/onboarding/profile",
  /** 3g — Here's your website (after 3f Continue). */
  onboardingWebsite: "/onboarding/website",
  /** Dashboard: Bookings is its first screen (C0 first time, C1 once set up). */
  dashboard: "/bookings",
  /** C5 — Availability (C0 "Set up bookings" / "Set hours & prices", C1 "Manage availability & Pricing"). */
  availability: "/bookings/availability",
} as const;

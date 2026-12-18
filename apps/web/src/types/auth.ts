/** Which screen of the auth flow the card shows. */
export type AuthStep =
  | { name: "email" } // 3a
  | { name: "phone" } // 3a-phone
  | { name: "password"; email: string } // 3b
  | { name: "create-password"; email: string } // 3c
  | { name: "reset-request"; email: string } // 3b-r1
  | { name: "reset-sent"; email: string } // 3b-r2
  | { name: "otp"; phone: string }; // 3e (phone path only; Figma has no OTP for email sign-up)

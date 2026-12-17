/** Which screen of the auth flow the card shows. New steps (3a-phone, 3e…) are added here. */
export type AuthStep =
  | { name: "email" } // 3a
  | { name: "password"; email: string } // 3b
  | { name: "create-password"; email: string } // 3c
  | { name: "reset-request"; email: string } // 3b-r1
  | { name: "reset-sent"; email: string }; // 3b-r2

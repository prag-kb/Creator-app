export type AuthStep =
  | { name: "email" }
  | { name: "phone" }
  | { name: "password"; email: string }
  | { name: "create-password"; email: string }
  | { name: "reset-request"; email: string }
  | { name: "reset-sent"; email: string } 
  | { name: "otp"; phone: string };

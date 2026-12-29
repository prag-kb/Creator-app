// Every API address the web app calls. Page addresses are in lib/routes.ts.

export const auth = {
  lookup: "/api/auth/lookup",
  login: "/api/auth/login",
  register: "/api/auth/register",
  logout: "/api/auth/logout",
  sendOtp: "/api/auth/otp/send",
  verifyOtp: "/api/auth/otp/verify",
  forgotPassword: "/api/auth/password/forgot",
};

export const user = {
  me: "/api/me",
  profile: "/api/profile",
  avatar: "/api/profile/avatar",
  checkUsername: "/api/username/check",
  site: "/api/site",
};

export const bookings = {
  overview: "/api/bookings",
  cancelUpcoming: "/api/bookings/cancel-upcoming",
  resetDemo: "/api/bookings/reset-demo",
  // These need the booking's id, so they are functions.
  accept: (id: string) => `/api/bookings/${encodeURIComponent(id)}/accept`,
  decline: (id: string) => `/api/bookings/${encodeURIComponent(id)}/decline`,
  undoDecline: (id: string) => `/api/bookings/${encodeURIComponent(id)}/undo-decline`,
  cancel: (id: string) => `/api/bookings/${encodeURIComponent(id)}/cancel`,
  confirmTime: (id: string) => `/api/bookings/${encodeURIComponent(id)}/confirm-time`,
};

export const events = {
  all: "/api/events",
  one: (id: string) => `/api/events/${encodeURIComponent(id)}`,
};

export const agent = {
  requests: "/api/agent/requests",
  undo: (id: string) => `/api/agent/requests/${encodeURIComponent(id)}/undo`,
};

export const documents = {
  ask: "/api/documents/ask",
};

export const availability = {
  hours: "/api/availability",
};

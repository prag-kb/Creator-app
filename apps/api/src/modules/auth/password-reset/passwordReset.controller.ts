import type { RequestHandler } from "express";
import type { PasswordResetService } from "./passwordReset.service.js";

export function createPasswordResetController(service: PasswordResetService) {
  const forgot: RequestHandler = async (req, res) => {
    const email = String(req.body.email).trim().toLowerCase();
    await service.requestReset(email);
    res.status(200).json({ email });
  };
  return { forgot };
}

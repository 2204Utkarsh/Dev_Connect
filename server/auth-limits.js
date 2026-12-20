import rateLimit from "express-rate-limit";
import { digest, str } from "./utils.js";

const WINDOW = 15 * 60 * 1000;

const emailKey = (req) => digest(str(req.body?.email, 254).toLowerCase());

function makeLimit(limit, error, options = {}) {
  return rateLimit({
    windowMs: WINDOW,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error },
    ...options,
  });
}

export function createAuthLimiters() {
  return {
    loginIpLimit: makeLimit(
      30,
      "Too many login attempts. Please try again later.",
      { skipSuccessfulRequests: true },
    ),

    loginEmailLimit: makeLimit(
      10,
      "Too many login attempts. Please try again later.",
      {
        keyGenerator: emailKey,
        skipSuccessfulRequests: true,
      },
    ),

    forgotIpLimit: makeLimit(
      8,
      "Too many password reset requests. Please try again later.",
    ),

    forgotEmailLimit: makeLimit(
      3,
      "Too many password reset requests. Please try again later.",
      { keyGenerator: emailKey },
    ),

    verifyUserLimit: makeLimit(
      3,
      "Too many verification requests. Please try again later.",
      {
        keyGenerator: (req) => String(req.user?.id || req.ip),
      },
    ),

    registerIpLimit: makeLimit(
      5,
      "Too many registration attempts. Please try again later.",
    ),
  };
}

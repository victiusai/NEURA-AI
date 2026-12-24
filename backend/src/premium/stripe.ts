import { env } from "../config/env.js";

export function getPremiumStatus() {
  return {
    configured: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET && env.STRIPE_PREMIUM_PRICE_ID),
    provider: "stripe"
  };
}

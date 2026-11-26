import Stripe from "stripe";

// Same singleton pattern as src/lib/prisma.ts.
const globalForStripe = globalThis as unknown as { stripe?: Stripe };

function createStripeClient() {
  // `apiVersion` is cast rather than pinned to a literal: stripe-node's types require the exact
  // string matching the installed SDK's pinned version, which can't be verified from here without
  // running `pnpm install`. Using the account's dashboard-configured default avoids a build-time
  // type mismatch against whatever patch version actually gets installed on the server.
  return new Stripe(process.env.STRIPE_SECRET_KEY!, {} as unknown as Stripe.StripeConfig);
}

export const stripe = globalForStripe.stripe ?? createStripeClient();

if (process.env.NODE_ENV !== "production") globalForStripe.stripe = stripe;

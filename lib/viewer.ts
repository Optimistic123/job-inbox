import { getIdentity, requireIdentity } from "../cursor/identity.js";

export { getIdentity, requireIdentity };

export type Identity = Awaited<ReturnType<typeof getIdentity>>;
export type VerifiedIdentity = Extract<Identity, { verified: true }>;

export function isVerified(identity: Identity): identity is VerifiedIdentity {
  return identity.verified === true;
}

export function viewerLabel(identity: Identity): { name: string; email: string; simulated: boolean; signedIn: boolean } {
  if (!identity.verified) {
    return { name: "", email: "", simulated: false, signedIn: false };
  }
  return {
    name: identity.name || (identity.kind === "key" ? "API key" : "Signed-in viewer"),
    email: identity.email || "",
    simulated: identity.simulated === true,
    signedIn: true,
  };
}

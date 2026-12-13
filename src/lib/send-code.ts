// Outcome of the "send me a code" request on the sign-in screen. Better Auth answers 200 for an invited
// address and for an unknown one alike, so a failure message here reveals nothing about who is invited.

// Server rate limit (429): a new code would not help.
export const RATE_LIMITED = "Trop d'essais. Patiente une minute puis recommence.";
// Any other failure (non-2xx, network): the code was not sent, stay on the email step.
export const SEND_FAILED = "Envoi impossible. Réessaie dans un instant.";

// null means the request succeeded: move to the code step.
export function sendCodeError(error: { status?: number } | null | undefined): string | null {
  if (!error) return null;
  return error.status === 429 ? RATE_LIMITED : SEND_FAILED;
}

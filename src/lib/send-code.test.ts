import { describe, expect, test } from "vitest";
import { SEND_FAILED, RATE_LIMITED, sendCodeError } from "./send-code";

describe("sendCodeError", () => {
  test("une réponse 2xx passe à l'étape du code", () => {
    expect(sendCodeError(null)).toBeNull();
  });

  test("429 : trop d'essais", () => {
    expect(sendCodeError({ status: 429 })).toBe(RATE_LIMITED);
  });

  test.each([400, 403, 500, 502, 0, undefined])("statut %s : on reste sur l'adresse", (status) => {
    expect(sendCodeError({ status })).toBe(SEND_FAILED);
  });

  test("le message d'échec est celui attendu", () => {
    expect(SEND_FAILED).toBe("Envoi impossible. Réessaie dans un instant.");
  });
});

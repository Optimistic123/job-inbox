import assert from "node:assert/strict";
import test from "node:test";
import { decryptString, encryptString } from "../lib/crypto";

test("encrypts and decrypts Gmail token payloads", () => {
  const secret = "test-token-encryption-key-value";
  const payload = JSON.stringify({ access_token: "ya29.example", refresh_token: "1//example" });
  const enc = encryptString(payload, secret);
  assert.notEqual(enc, payload);
  assert.equal(decryptString(enc, secret), payload);
  assert.throws(() => decryptString(enc, "different-token-encryption-key"));
});

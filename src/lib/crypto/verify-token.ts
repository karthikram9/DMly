import assert from "node:assert/strict";

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // Environment variables may already be provided by the host process.
  }

  const { decryptToken, encryptToken } = await import("./token");

  const sample = "test-ig-token";

  // 1. Round-trip encryption/decryption
  const encryptedA = encryptToken(sample);
  assert.equal(decryptToken(encryptedA), sample);

  // 2. Unique IVs produce different ciphertexts for the same plaintext
  const encryptedB = encryptToken(sample);
  assert.notEqual(
    encryptedA,
    encryptedB,
    "Encrypting the same plaintext twice must produce different ciphertexts"
  );
  assert.equal(decryptToken(encryptedB), sample);

  // 3. Tampering with 1 character of ciphertext causes decryptToken to throw
  const parts = encryptedA.split(":");
  assert.equal(parts.length, 3);
  const [ivPart, tagPart, cipherPart] = parts;
  const firstCipherChar = cipherPart.charAt(0);
  const flippedCipherChar = firstCipherChar === "A" ? "B" : "A";
  const tamperedCipher = `${ivPart}:${tagPart}:${flippedCipherChar}${cipherPart.slice(1)}`;

  assert.throws(
    () => decryptToken(tamperedCipher),
    /Failed to decrypt token/,
    "Tampered ciphertext must throw"
  );

  // Also verify tampering with authTag throws
  const firstTagChar = tagPart.charAt(0);
  const flippedTagChar = firstTagChar === "A" ? "B" : "A";
  const tamperedTag = `${ivPart}:${flippedTagChar}${tagPart.slice(1)}:${cipherPart}`;

  assert.throws(
    () => decryptToken(tamperedTag),
    /Failed to decrypt token/,
    "Tampered authTag must throw"
  );

  console.log("Token encryption verification passed!");
}

main().catch((error: unknown) => {
  console.error("Token verification failed:", error);
  process.exit(1);
});

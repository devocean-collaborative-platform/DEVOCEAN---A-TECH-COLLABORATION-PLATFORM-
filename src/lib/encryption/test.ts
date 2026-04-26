import {
  encryptMessage,
  decryptMessage,
  deriveTeamKey
} from "./index";

// Mock the environment variable for testing
process.env.NEXT_PUBLIC_ENCRYPTION_SALT = "test-salt-123456789012345678901234";

async function testEncryption() {
  try {
    const originalText = "hello";
    const teamId = "team-test-id";

    console.log("Original:", originalText);

    // Step 1 — Derive key first
    const key = await deriveTeamKey(teamId);

    // Step 2 — Encrypt
    const encrypted = await encryptMessage(
      originalText,
      key
    );

    console.log("Encrypted:", encrypted);

    // Step 3 — Decrypt
    const decrypted = await decryptMessage(
      encrypted,
      key
    );

    console.log("Decrypted:", decrypted);

    // Step 4 — Validate
    if (decrypted === originalText) {
      console.log("✅ Encryption Test PASSED");
    } else {
      console.log("❌ Encryption Test FAILED");
    }

  } catch (error) {
    console.error("❌ Test Error:", error);
  }
}

testEncryption();

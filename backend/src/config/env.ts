// ============================================================================
// Centralized Environment & Security Configuration Helpers
// ============================================================================

const DEV_TEST_JWT_FALLBACK = "cyberguard_dev_test_jwt_secret";

/**
 * Returns the JWT signing/verification secret.
 * In production, JWT_SECRET must be explicitly configured.
 * In development/test environments, falls back to a non-production secret.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret && secret.length > 0) {
    return secret;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable is required in production");
  }

  return DEV_TEST_JWT_FALLBACK;
}

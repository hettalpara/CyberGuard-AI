import { describe, it, expect, afterEach } from "vitest";
import { getJwtSecret } from "../src/config/env";
import { validateAndNormalizeUrl } from "../src/utils/url.util";

describe("Security & Configuration Hardening", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("getJwtSecret", () => {
    it("returns configured JWT_SECRET when set", () => {
      process.env.JWT_SECRET = "super-secret-prod-key";
      process.env.NODE_ENV = "production";
      expect(getJwtSecret()).toBe("super-secret-prod-key");
    });

    it("throws in production when JWT_SECRET is missing", () => {
      delete process.env.JWT_SECRET;
      process.env.NODE_ENV = "production";
      expect(() => getJwtSecret()).toThrow("JWT_SECRET environment variable is required in production");
    });

    it("returns non-production fallback in test/dev when JWT_SECRET is unset", () => {
      delete process.env.JWT_SECRET;
      process.env.NODE_ENV = "test";
      expect(getJwtSecret()).toBeTruthy();
    });
  });

  describe("validateAndNormalizeUrl SSRF protection", () => {
    it("blocks bracketed IPv6 loopback and link-local addresses", () => {
      expect(validateAndNormalizeUrl("http://[::1]/admin").isValid).toBe(false);
      expect(validateAndNormalizeUrl("http://[fe80::1]/").isValid).toBe(false);
      expect(validateAndNormalizeUrl("http://[::ffff:127.0.0.1]/").isValid).toBe(false);
      expect(validateAndNormalizeUrl("http://169.254.169.254/latest/meta-data/").isValid).toBe(false);
    });

    it("allows valid public HTTPS URLs", () => {
      const res = validateAndNormalizeUrl("https://example.com/login");
      expect(res.isValid).toBe(true);
      expect(res.normalizedUrl).toBe("https://example.com/login");
    });
  });
});

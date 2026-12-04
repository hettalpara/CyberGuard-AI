import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { GeminiProvider } from "../src/services/ai/gemini.provider";
import type { SecurityAnalysisInput } from "../src/services/ai/ai.interface";

describe("GeminiProvider.generateSecurityExplanation", () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv, GEMINI_API_KEY: "test-gemini-key" };
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("passes actual safe URL evidence and preserves SAFE severity", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    summary:
                      "No known threats were detected for https://example.com. Google Safe Browsing, VirusTotal (0/70), and URLhaus found no warnings, and HTTPS is valid. Still verify the address before entering sensitive details.",
                    whatItMeans:
                      "Active security checks did not find this website on known phishing or malware lists, and your connection is encrypted with HTTPS.",
                    whyItMatters:
                      "All available checks passed, though automated scans cannot guarantee a site is 100% safe.",
                    keyIndicators: [
                      "Google Safe Browsing: No threats matched.",
                      "VirusTotal: 0 out of 70 security engines flagged this URL.",
                      "HTTPS/TLS: Valid encrypted connection.",
                    ],
                    recommendedActions: [
                      "No known threats were detected by the available checks, though this does not guarantee the website is safe.",
                      "Verify the domain name before entering passwords or payment information.",
                    ],
                    userSafetyMessage:
                      "Clean checks do not guarantee complete safety; always verify before sharing sensitive info.",
                  }),
                },
              ],
            },
          },
        ],
      }),
    });
    global.fetch = mockFetch as any;

    const provider = new GeminiProvider();
    const input: SecurityAnalysisInput = {
      url: "https://example.com",
      domain: "example.com",
      riskScore: 0,
      riskLevel: "SAFE",
      confidence: 100,
      calculationMethod: "WEIGHTED_CALCULATION",
      factors: [],
      securityEvidence: {
        safeBrowsing: { checked: true, available: true, status: "CLEAN", threatDetected: false },
        virusTotal: { checked: true, available: true, maliciousCount: 0, suspiciousCount: 0, totalEngines: 70, detectionRatio: "0/70" },
        urlhaus: { checked: true, available: true, status: "CLEAN", match: false },
        ssl: { valid: true, status: "VALID", issuer: "DigiCert", protocol: "TLSv1.3" },
      },
    };

    const result = await provider.generateSecurityExplanation(input);

    expect(result.available).toBe(true);
    expect(result.severity).toBe("SAFE");
    expect(result.keyIndicators).toHaveLength(3);
    const bodySent = JSON.parse(mockFetch.mock.calls[0][1].body);
    const promptText = bodySent.contents[0].parts[0].text;
    expect(promptText).toContain("0/70");
    expect(promptText).toContain("Risk Score:\n0/100");
  });

  it("grounds suspicious URL fallback in VirusTotal ratio and HTTP findings without claiming HTTP proves malware", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "not-valid-json" }] } }],
      }),
    }) as any;

    const provider = new GeminiProvider();
    const input: SecurityAnalysisInput = {
      url: "http://login-verify-example.com",
      domain: "login-verify-example.com",
      riskScore: 48,
      riskLevel: "MODERATE",
      confidence: 90,
      calculationMethod: "WEIGHTED_CALCULATION",
      factors: [],
      securityEvidence: {
        safeBrowsing: { checked: true, available: true, status: "CLEAN", threatDetected: false },
        virusTotal: { checked: true, available: true, maliciousCount: 2, suspiciousCount: 0, totalEngines: 70, detectionRatio: "2/70" },
        urlhaus: { checked: true, available: true, status: "CLEAN", match: false },
        urlIntelligence: {
          status: "SUSPICIOUS",
          score: 40,
          level: "MODERATE",
          reasons: ["Contains deceptive login keywords"],
        },
        ssl: { valid: false, status: "HTTP_ONLY" },
      },
    };

    const result = await provider.generateSecurityExplanation(input);

    expect(result.available).toBe(true);
    expect(result.severity).toBe("MODERATE");
    expect(result.summary).toContain("48/100");
    expect(result.keyIndicators?.some((k) => k.includes("2 out of 70"))).toBe(true);
    expect(result.keyIndicators?.some((k) => k.includes("not be encrypted"))).toBe(true);
    expect(result.keyIndicators?.some((k) => k.includes("deceptive login keywords"))).toBe(true);
  });

  it("reflects confirmed malicious short-circuit override for CRITICAL URLs", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "{bad json" }] } }],
      }),
    }) as any;

    const provider = new GeminiProvider();
    const input: SecurityAnalysisInput = {
      url: "http://evil-phish.test/login",
      domain: "evil-phish.test",
      riskScore: 99,
      riskLevel: "CRITICAL",
      confidence: 100,
      overrideTriggered: true,
      overrideType: "GOOGLE_MALICIOUS",
      overrideReason: "Google Safe Browsing flagged SOCIAL_ENGINEERING",
      calculationMethod: "SHORT_CIRCUIT_OVERRIDE",
      factors: [],
      securityEvidence: {
        safeBrowsing: {
          checked: true,
          available: true,
          status: "MALICIOUS",
          threatDetected: true,
          threatTypes: ["SOCIAL_ENGINEERING"],
        },
        virusTotal: { checked: true, available: true, maliciousCount: 12, suspiciousCount: 1, totalEngines: 70, detectionRatio: "12/70" },
      },
    };

    const result = await provider.generateSecurityExplanation(input);

    expect(result.available).toBe(true);
    expect(result.severity).toBe("CRITICAL");
    expect(result.whatItMeans).toContain("Google Safe Browsing flagged SOCIAL_ENGINEERING");
    expect(result.recommendedActions?.[0]).toContain("Do not open");
  });

  it("treats unavailable providers as unknown rather than clean", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "invalid json" }] } }],
      }),
    });
    global.fetch = mockFetch as any;

    const provider = new GeminiProvider();
    const input: SecurityAnalysisInput = {
      url: "https://unknown-site.example",
      domain: "unknown-site.example",
      riskScore: null,
      riskLevel: "INCONCLUSIVE",
      confidence: 20,
      factors: [],
      securityEvidence: {
        safeBrowsing: { checked: false, available: false, status: "UNAVAILABLE", threatDetected: false },
        virusTotal: { checked: false, available: false, maliciousCount: 0, suspiciousCount: 0, totalEngines: 0 },
        urlhaus: { checked: false, available: false, status: "UNAVAILABLE", match: false },
      },
    };

    const result = await provider.generateSecurityExplanation(input);

    expect(result.available).toBe(true);
    expect(result.severity).toBe("INCONCLUSIVE");
    expect(result.summary).toContain("could not determine this website's safety with confidence");
    expect(result.keyIndicators?.some((k) => k.includes("not treated as clean"))).toBe(true);

    const bodySent = JSON.parse(mockFetch.mock.calls[0][1].body);
    const promptText = bodySent.contents[0].parts[0].text;
    expect(promptText).toContain("Unavailable / Unverified Providers (DO NOT treat as clean):");
    expect(promptText).toContain("Google Safe Browsing, VirusTotal, URLhaus");
  });
});

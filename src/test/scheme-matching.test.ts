
import { describe, expect, it } from "vitest";
import { matchFarmerSchemes } from "@/lib/scheme-matching";

describe("Farmer Scheme Matching", () => {
  it("matches tenant farmers with KCC for crop loans", () => {
    const results = matchFarmerSchemes({
      landOwnership: "tenant",
      supportNeed: "crop_loan",
      crops: ["paddy"],
    });

    expect(results).toHaveLength(1);
    expect(results[0]!.scheme.id).toBe("kcc");
    expect(results[0]!.status).toBe("potential_match");
  });

  it("does not match tenant farmers with PM-KISAN ownership criteria", () => {
    const results = matchFarmerSchemes({
      landOwnership: "tenant",
      supportNeed: "income_support",
    });

    expect(results[0]!.scheme.id).toBe("pm-kisan");
    expect(results[0]!.status).toBe("not_matched");
  });

  it("requests more information for crop insurance", () => {
    const results = matchFarmerSchemes({
      landOwnership: "owned",
      supportNeed: "crop_insurance",
      crops: ["paddy"],
    });

    expect(results[0]!.scheme.id).toBe("pmfby");
    expect(results[0]!.status).toBe("needs_more_information");
  });

  it("requests clarification when land ownership is unknown", () => {
    const results = matchFarmerSchemes({
      landOwnership: "unknown",
      supportNeed: "income_support",
    });

    expect(results[0]!.status).toBe("needs_more_information");
  });
});

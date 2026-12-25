
import { getScheme, type Scheme } from "./schemes";

export type LandOwnership =
  | "owned"
  | "tenant"
  | "sharecropper"
  | "other"
  | "unknown";

export type SupportNeed =
  | "crop_loan"
  | "crop_insurance"
  | "income_support"
  | "other";

export type FarmerProfile = {
  district?: string;
  landOwnership: LandOwnership;
  crops?: string[];
  supportNeed: SupportNeed;
  area?: string;
  season?: string;
};

export type MatchStatus =
  | "potential_match"
  | "needs_more_information"
  | "not_matched";

export type SchemeMatch = {
  scheme: Scheme;
  status: MatchStatus;
  reason: string;
  missingInformation: string[];
};

export function matchFarmerSchemes(
  profile: FarmerProfile,
): SchemeMatch[] {
  const results: SchemeMatch[] = [];

  // 1. Kisan Credit Card
  if (
    profile.supportNeed === "crop_loan" ||
    profile.supportNeed === "other"
  ) {
    const scheme = getScheme("kcc");

    if (scheme) {
      if (
        profile.landOwnership === "owned" ||
        profile.landOwnership === "tenant" ||
        profile.landOwnership === "sharecropper"
      ) {
        results.push({
          scheme,
          status: "potential_match",
          reason:
            "The scheme information includes owner cultivators, tenant farmers and sharecroppers.",
          missingInformation: [
            "Confirm the bank's current application and lending requirements.",
          ],
        });
      } else {
        results.push({
          scheme,
          status: "needs_more_information",
          reason:
            "Your land cultivation arrangement needs clarification.",
          missingInformation: [
            "Confirm your cultivator status and available supporting documents.",
          ],
        });
      }
    }
  }

  // 2. PM-KISAN
  if (
    profile.supportNeed === "income_support" ||
    profile.supportNeed === "other"
  ) {
    const scheme = getScheme("pm-kisan");

    if (scheme) {
      if (profile.landOwnership === "owned") {
        results.push({
          scheme,
          status: "potential_match",
          reason:
            "PM-KISAN covers farmer families with cultivable land in their own names, subject to exclusions and government verification.",
          missingInformation: [
            "Confirm family eligibility and applicable exclusions.",
            "Verify land records through the relevant state authority.",
          ],
        });
      } else if (
        profile.landOwnership === "tenant" ||
        profile.landOwnership === "sharecropper" ||
        profile.landOwnership === "other"
      ) {
        results.push({
          scheme,
          status: "not_matched",
          reason:
            "The available scheme information specifies cultivable land in the farmer family's own names. Your stated land arrangement does not meet this known criterion.",
          missingInformation: [],
        });
      } else {
        results.push({
          scheme,
          status: "needs_more_information",
          reason:
            "Land ownership information is required to assess the known PM-KISAN criteria.",
          missingInformation: [
            "Confirm whether cultivable land is registered in the farmer family's name.",
          ],
        });
      }
    }
  }

  // 3. PM Fasal Bima Yojana
  if (
    profile.supportNeed === "crop_insurance" ||
    profile.supportNeed === "other"
  ) {
    const scheme = getScheme("pmfby");

    if (scheme) {
      results.push({
        scheme,
        status: "needs_more_information",
        reason:
          "Crop insurance may be relevant, but the notified crop, area and season must be confirmed with the agriculture office or insurer.",
        missingInformation: [
          "Confirm the notified crop.",
          "Confirm the notified area.",
          "Confirm the current insurance season.",
        ],
      });
    }
  }

  return results;
}

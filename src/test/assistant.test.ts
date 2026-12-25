
import { describe, expect, it } from "vitest";
import { guidedAssistant } from "@/lib/assistant";
import { searchSchemes } from "@/lib/schemes";

describe("guided assistant", () => {
  it("asks follow-ups one at a time, then offers results", () => {
    // First question
    const a = guidedAssistant.reply({
      category: "farmers",
      lang: "en",
      step: 0,
      userText: "crop loan",
    });

    expect(a.showResults).toBe(false);

    // Second question
    const b = guidedAssistant.reply({
      category: "farmers",
      lang: "en",
      step: 1,
      userText: "own land",
    });

    expect(b.showResults).toBe(false);

    // Third question
    const c = guidedAssistant.reply({
      category: "farmers",
      lang: "en",
      step: 2,
      userText: "paddy",
    });

    expect(c.showResults).toBe(false);

    // All questions completed
    const d = guidedAssistant.reply({
      category: "farmers",
      lang: "en",
      step: 3,
      userText: "crop insurance",
    });

    expect(d.showResults).toBe(true);
  });
});

describe("search", () => {
  it("understands Tamil and Tanglish words", () => {
    expect(searchSchemes("விவசாயி").length).toBeGreaterThan(0);

    expect(
      searchSchemes("vivasaya kadan").map((s) => s.id)
    ).toContain("kcc");
  });
});

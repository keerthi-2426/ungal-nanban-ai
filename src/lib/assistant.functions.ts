
import { GoogleGenAI, type Content } from "@google/genai";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  assistantInstructions,
  allowedSchemeIds,
} from "./assistant-context";
import { guidedAssistant } from "./assistant";
import { getScheme, searchSchemes, schemes } from "./schemes";
import { verifiedOfficialUrl } from "./scheme-trust";
import { matchFarmerSchemes } from "./scheme-matching";

const category = z.enum([
  "students",
  "investment",
  "business",
  "singleParent",
  "farmers",
]);

const language = z.enum(["en", "ta"]);

const requestSchema = z.object({
  category,
  lang: language,
  schemeId: z.string().max(80).optional(),
  messages: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      text: z.string().max(6000),
    }),
  ).min(1).max(60),
  image: z.string()
    .max(5_600_000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
    .optional(),
});

// Structured farmer profile extracted by Gemini.
const farmerProfileSchema = z.object({
  district: z.string(),
  landOwnership: z.enum([
    "owned",
    "tenant",
    "sharecropper",
    "other",
    "unknown",
  ]),
  crops: z.array(z.string()),
  supportNeed: z.enum([
    "crop_loan",
    "crop_insurance",
    "income_support",
    "other",
  ]),
  area: z.string(),
  season: z.string(),
});

const replySchema = z.object({
  text: z.string().min(1),
  schemeIds: z.array(z.string()),
  farmerProfile: farmerProfileSchema.optional(),
});

let aiClient: GoogleGenAI | undefined;

function getAI(): GoogleGenAI {
  const apiKey = process.env["GEMINI_API_KEY"];

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        apiVersion: "v1beta",
      },
    });
  }

  return aiClient;
}

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  const value = error as {
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
  };

  if (typeof value.status === "number") return value.status;
  if (typeof value.statusCode === "number") return value.statusCode;
  if (typeof value.code === "number") return value.code;

  return undefined;
}

async function withRetry<T>(
  operation: () => Promise<T>,
  attempts = 2,
): Promise<T> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const status = getErrorStatus(error);

      const temporary =
        status === 429 ||
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504;

      if (!temporary || attempt === attempts) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 700));
    }
  }

  throw new Error("AI request failed");
}

// AI scheme assistance with a question-first profile flow.
export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((input) => requestSchema.parse(input))
  .handler(async ({ data }) => {
    try {
      const userMessages = data.messages.filter(
        (message) => message.role === "user",
      );

      const latestUserMessage =
        userMessages[userMessages.length - 1]?.text ?? "";
          const ai = getAI();

      const recentUserQuery = userMessages
        .slice(-6)
        .map((message) => message.text)
        .join(" ");

      const matchedSchemes = data.schemeId
        ? []
        : searchSchemes(
            recentUserQuery,
            data.category,
          ).slice(0, 4);

      const candidateIds = data.schemeId
        ? [data.schemeId]
        : matchedSchemes.length > 0
          ? matchedSchemes.map((scheme) => scheme.id)
          : schemes
              .filter((scheme) => scheme.category === data.category)
              .map((scheme) => scheme.id);

      const isFarmerDiscovery =
        data.category === "farmers" && !data.schemeId;

      const baseInstructions = assistantInstructions(
        data.category,
        data.lang,
        data.schemeId,
        recentUserQuery,
      );

      const farmerInstructions = `
FARMER PROFILE EXTRACTION:

Understand the complete conversation history.

Extract these fields from the user's answers:

1. district
2. landOwnership
3. crops
4. supportNeed
5. area
6. season

landOwnership must be exactly one of:
owned, tenant, sharecropper, other, unknown.

supportNeed must be exactly one of:
crop_loan, crop_insurance, income_support, other.

Understand Tamil, Tanglish and English answers.

Do not guess missing information.

For missing district, area or season, return an empty string.
For missing crops, return an empty array.
For missing land ownership, return unknown.
For unclear support needs, return other.

Do not assume eligibility based on occupation or keywords.

Return the farmerProfile in the JSON response.
`;

      const instructions = isFarmerDiscovery
        ? `${baseInstructions}\n${farmerInstructions}`
        : baseInstructions;

      // Explicit Gemini Content type supports both text and image parts.
      const contents: Content[] = data.messages.map((message) => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.text }],
      }));

      if (data.image) {
        const commaIndex = data.image.indexOf(",");
        const mimeType = data.image.slice(
          5,
          data.image.indexOf(";"),
        );
        const base64 = data.image.slice(commaIndex + 1);

        contents.push({
          role: "user",
          parts: [
            {
              text: "Explain the attached redacted application screenshot in the selected scheme context. Do not assume information that is not visible.",
            },
            {
              inlineData: {
                mimeType,
                data: base64,
              },
            },
          ],
        });
      }

      const farmerProfileJsonSchema = {
        type: "OBJECT",
        properties: {
          district: {
            type: "STRING",
          },
          landOwnership: {
            type: "STRING",
            enum: [
              "owned",
              "tenant",
              "sharecropper",
              "other",
              "unknown",
            ],
          },
          crops: {
            type: "ARRAY",
            items: {
              type: "STRING",
            },
          },
          supportNeed: {
            type: "STRING",
            enum: [
              "crop_loan",
              "crop_insurance",
              "income_support",
              "other",
            ],
          },
          area: {
            type: "STRING",
          },
          season: {
            type: "STRING",
          },
        },
        required: [
          "district",
          "landOwnership",
          "crops",
          "supportNeed",
          "area",
          "season",
        ],
        propertyOrdering: [
          "district",
          "landOwnership",
          "crops",
          "supportNeed",
          "area",
          "season",
        ],
      };

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents,
          config: {
            systemInstruction: instructions,
            responseMimeType: "application/json",
            responseJsonSchema: {
              type: "OBJECT",
              properties: {
                text: {
                  type: "STRING",
                },
                schemeIds: {
                  type: "ARRAY",
                  items: {
                    type: "STRING",
                  },
                },
                ...(isFarmerDiscovery
                  ? {
                      farmerProfile: farmerProfileJsonSchema,
                    }
                  : {}),
              },
              required: isFarmerDiscovery
                ? ["text", "schemeIds", "farmerProfile"]
                : ["text", "schemeIds"],
              propertyOrdering: isFarmerDiscovery
                ? ["text", "schemeIds", "farmerProfile"]
                : ["text", "schemeIds"],
            },
          },
        }),
      );

      if (!response.text) {
        return {
          ok: false as const,
          error: "incomplete",
        };
      }

      const reply = replySchema.parse(
        JSON.parse(response.text),
      );

      // Deterministic farmer scheme matching.
      const farmerMatches =
        isFarmerDiscovery && reply.farmerProfile
          ? matchFarmerSchemes(reply.farmerProfile)
              .filter(
                (match) => match.status !== "not_matched",
              )
              .map((match) => match.scheme.id)
          : null;

      const selectedSchemeIds =
        farmerMatches !== null
          ? farmerMatches
          : reply.schemeIds.filter((id) =>
              candidateIds.includes(id),
            );

      return {
        ok: true as const,
        text: reply.text,
        schemeIds: allowedSchemeIds(
          data.category,
          selectedSchemeIds,
          data.schemeId,
        ),
      };
    } catch (error) {
      const status = getErrorStatus(error);

      console.error("Gemini assistance failed:", {
        status,
        message:
          error instanceof Error
            ? error.message
            : "Unknown error",
      });

      return {
        ok: false as const,
        error: status === 429 ? "busy" : "unavailable",
      };
    }
  });

  export const synthesizeSpeech = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({
      text: z.string().min(1).max(2000),
      lang: language,
    }).parse(input),
  )
  .handler(async ({ data }) => {
    try {
      const ai = getAI();

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-3.8-flash-tts",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: data.text,
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              languageCode: data.lang === "ta" ? "ta-IN" : "en-IN",
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: "Kore",
                },
              },
            },
          },
        }),
      );

      const audioPart =
        response.candidates?.[0]?.content?.parts?.find(
          (part) => part.inlineData?.data,
        );

      if (!audioPart?.inlineData?.data) {
        console.error("Gemini returned no speech audio");
        
        return {
          ok: false as const,
          error: "incomplete",
        };
      }

      const mimeType = audioPart.inlineData.mimeType || "audio/wav";
      console.log("Gemini TTS audio format:", mimeType);
      return {
        ok: true as const,
        audio: `data:${mimeType};base64,${audioPart.inlineData.data}`,
      };
    } catch (error) {
      console.error("Gemini TTS failed:", error);

      return {
        ok: false as const,
        error: "unavailable",
      };
    }
  });
  
  export const transcribeSpeech = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({
      audio: z.string().min(1).max(10_000_000),
      mimeType: z.string().min(1).max(100),
      lang: language,
    }).parse(input),
  )
  .handler(async ({ data }) => {
    try {
      const ai = getAI();

      // Remove browser codec information from the MIME type.
      const mimeType = (data.mimeType.split(";")[0] ?? data.mimeType)
        .trim()
        .toLowerCase();

      const prompt =
        data.lang === "ta"
          ? "Transcribe all the spoken words accurately. The speaker may use Tamil, Tanglish, or a mixture of Tamil and English. Preserve the original language and words. Do not translate, summarize, or answer the speaker. Return only the transcript."
          : "Transcribe all the spoken words accurately in Indian English. The speaker may mix English with Tamil words. Preserve the original language and words. Do not translate, summarize, or answer the speaker. Return only the transcript.";

      const models = [
        "gemini-3.5-transcribe",
        "gemini-3.5-flash-lite",
      ];

      for (const model of models) {
        try {
          console.log("Trying speech transcription model:", model);
          console.log("Recorded audio MIME type:", mimeType);
          console.log("Recorded audio base64 length:", data.audio.length);

          const response = await withRetry(() =>
            ai.models.generateContent({
              model,
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: prompt,
                    },
                    {
                      inlineData: {
                        mimeType,
                        data: data.audio,
                      },
                    },
                  ],
                },
              ],
            }),
          );

          const transcript = response.text?.trim();

          if (transcript) {
            console.log("Speech transcription successful:", model);

            return {
              ok: true as const,
              text: transcript,
            };
          }

          console.warn("Transcription returned empty text:", model);
        } catch (error) {
          console.error(`Transcription failed with ${model}:`, error);
        }
      }

      return {
        ok: false as const,
        error: "unavailable",
      };
    } catch (error) {
      console.error("Speech transcription setup failed:", error);

      return {
        ok: false as const,
        error: "unavailable",
      };
    }
  });

// Check a curated official scheme link.
export const checkOfficialLink = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({
      schemeId: z.string().min(1).max(80),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const scheme = getScheme(data.schemeId);

    if (!scheme) {
      return {
        ok: false as const,
        error: "not_found",
      };
    }
    const url = verifiedOfficialUrl(scheme.url, scheme.verification);

    if (!url) {
      return {
        ok: false as const,
        error: "unverified",
      };
    }

    try {
      const response = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        signal: AbortSignal.timeout(8000),
      });

      return {
        ok: response.ok,
        status: response.status,
        url,
      };
    } catch {
      return {
        ok: false as const,
        error: "unavailable",
      };
    }
  });

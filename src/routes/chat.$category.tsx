import { guidedAssistant } from "@/lib/assistant";
import { useEffect, useRef, useState } from "react";
import {
  createFileRoute,
  Link,
  useNavigate,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  GraduationCap,
  Info,
  Volume2,
  Mic,
  Keyboard,
  Send,
  Pause,
  Play,
  Square,
} from "lucide-react";

import { askAssistant } from "@/lib/assistant.functions";

import { isCategory, type Lang } from "@/lib/i18n";
import { schemes } from "@/lib/schemes";
import {
  getState,
  setState,
  uid,
  updateConversation,
  useAppState,
  type Msg,
} from "@/lib/store";
import { useSpeechInput, useSpeechOutput } from "@/hooks/use-speech";
import { SchemeCard } from "@/components/app/SchemeCard";

type Message = Msg;

const categoryNames: Record<string, string> = {
  students: "Students Scholarship",
  investment: "Financial Support",
  business: "Business Support",
  singleParent: "Single Parent Support",
  farmers: "Farmer Support",
};

export const Route = createFileRoute("/chat/$category")({
  validateSearch: (search: Record<string, unknown>) => ({
    scheme:
      typeof search["scheme"] === "string"
        ? search["scheme"]
        : undefined,
    c:
      typeof search["c"] === "string"
        ? search["c"]
        : undefined,
  }),
  component: ChatPage,
});

function ChatPage() {
  const { category: rawCategory } = Route.useParams();
  const { scheme: schemeParam, c: conversationParam } = Route.useSearch();

  const navigate = useNavigate();

  const category = isCategory(rawCategory) ? rawCategory : "students";
  const lang = (useAppState((s) => s.lang) ?? "en") as Lang;

  const ask = useServerFn(askAssistant);
  const voice = useSpeechOutput(lang);

  const selectedScheme = schemes.find(
    (item) => item.id === schemeParam && item.category === category
  );

  const openingText = selectedScheme
    ? `Welcome! I'm here to help you understand ${selectedScheme.name[lang]}. What would you like to know?`
    : guidedAssistant.opening(category, lang);

  const inputRef = useRef<HTMLInputElement>(null);
  const lastInitKey = useRef("");

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(
    conversationParam ?? null
  );

  const [schemeIds, setSchemeIds] = useState<string[]>(
    selectedScheme ? [selectedScheme.id] : []
  );

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "opening",
      role: "assistant",
      text: openingText,
    },
  ]);

  // Restore existing conversations or create a new one.
  useEffect(() => {
    const initKey = `${category}:${conversationParam ?? "new"}:${schemeParam ?? ""}`;

    if (lastInitKey.current === initKey) return;
    lastInitKey.current = initKey;

    if (conversationParam) {
      const existing = getState().conversations.find(
        (conversation) =>
          conversation.id === conversationParam &&
          conversation.category === category
      );

      if (existing) {
        setConversationId(existing.id);
        setMessages(existing.messages);

        // Do not automatically display schemes when restoring history.
        setSchemeIds(selectedScheme ? [selectedScheme.id] : []);

        return;
      }
    }

    const id = uid();

    const firstMessage: Message = {
      id: uid(),
      role: "assistant",
      text: openingText,
    };

    const newConversation = {
      id,
      category,
      createdAt: Date.now(),
      step: 0,
      messages: [firstMessage],
    };

    setState((state) => ({
      ...state,
      conversations: [
        newConversation,
        ...state.conversations,
      ],
    }));

    setConversationId(id);
    setMessages([firstMessage]);
    setSchemeIds(selectedScheme ? [selectedScheme.id] : []);

    void navigate({
      to: "/chat/$category",
      params: { category },
      search: {
        c: id,
        scheme: schemeParam,
      },
      replace: true,
    });
  }, [
    category,
    conversationParam,
    openingText,
    navigate,
    schemeParam,
    selectedScheme?.id,
  ]);

  function persistMessages(nextMessages: Message[]) {
    if (!conversationId) return;

    updateConversation(conversationId, (conversation) => ({
      ...conversation,
      messages: nextMessages,
      step: nextMessages.filter(
        (message) => message.role === "user"
      ).length,
    }));
  }

  async function sendMessage(voiceText?: string) {
    const question = (voiceText ?? input).trim();

    if (!question || busy || !conversationId) return;

    const userMessage: Message = {
      id: uid(),
      role: "user",
      text: question,
    };

    const updated: Message[] = [
      ...messages,
      userMessage,
    ];

    setMessages(updated);
    persistMessages(updated);
    setInput("");
    setBusy(true);

    try {
      const result = await ask({
        data: {
          category,
          lang,
          schemeId: selectedScheme?.id,
          messages: updated,
        },
      });

      if (result.ok) {
        const assistantMessage: Message = {
          id: uid(),
          role: "assistant",
          text: result.text,
        };

        const completeMessages = [
          ...updated,
          assistantMessage,
        ];

        setMessages(completeMessages);
        persistMessages(completeMessages);

        // Only show schemes explicitly returned by the AI.
        // Never add default category schemes during the question flow.
        const validIds = (result.schemeIds ?? []).filter((id) =>
          schemes.some(
            (scheme) =>
              scheme.id === id &&
              scheme.category === category
          )
        );

        setSchemeIds(
          selectedScheme
            ? [selectedScheme.id]
            : [...new Set(validIds)].slice(0, 3)
        );

        voice.speak(result.text);
      } else {
        const fallback =
          "I'm sorry, the AI service is temporarily unavailable. Please try again. Your conversation is saved.";

        const assistantMessage: Message = {
          id: uid(),
          role: "assistant",
          text: fallback,
        };

        const completeMessages = [
          ...updated,
          assistantMessage,
        ];

        setMessages(completeMessages);
        persistMessages(completeMessages);

        setSchemeIds(selectedScheme ? [selectedScheme.id] : []);

        voice.speak(fallback);
      }
    } catch (error) {
      console.error("Assistant request failed:", error);

      const fallback =
  "I'm sorry, I couldn't connect to the AI service. Please try sending your message again.";

      const assistantMessage: Message = {
        id: uid(),
        role: "assistant",
        text: fallback,
      };

      const completeMessages = [
        ...updated,
        assistantMessage,
      ];

      setMessages(completeMessages);
      persistMessages(completeMessages);

      // Do not show scheme cards during fallback questions.
      setSchemeIds(selectedScheme ? [selectedScheme.id] : []);

      voice.speak(fallback);
    } finally {
      setBusy(false);
    }
  }

  const speechInput = useSpeechInput(lang, (recognizedText) => {
    setInput(recognizedText);
    void sendMessage(recognizedText);
  });

  const matchedSchemes = schemes.filter((item) =>
    schemeIds.includes(item.id)
  );

  const micMessage =
    speechInput.error === "denied"
      ? "Please allow microphone access in your browser."
      : speechInput.error === "unsupported"
        ? "Microphone recording is not supported by this browser."
        : speechInput.error === "failed"
          ? "Could not understand your speech. Please try again."
          : "";

  return (
    <main className="flex h-[100dvh] min-h-[560px] flex-col overflow-hidden bg-gradient-to-br from-[#fff4fc] via-[#fceeff] to-[#f5edff] text-[#29233a]">

      <header className="shrink-0 border-b border-[#eaddec] bg-white/55 px-5 py-4 sm:px-10">
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <Link
            to="/home"
            aria-label="Back to home"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white shadow-sm transition hover:bg-[#f9eafa]"
          >
            <ArrowLeft className="h-6 w-6 text-[#a36bb7]" />
          </Link>

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#e98bc1] to-[#9875d8] text-white shadow-sm">
            <GraduationCap className="h-7 w-7" />
          </div>

          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold sm:text-xl">
              {categoryNames[category]}
            </h1>

            {selectedScheme && (
              <p className="truncate text-xs text-[#82738c]">
                {selectedScheme.name[lang]}
              </p>
            )}
          </div>
        </div>

        <div className="mx-auto mt-4 flex max-w-6xl items-center gap-2 text-sm text-[#81758a]">
          <Info className="h-4 w-4 shrink-0" />
          <span>
            AI-guided assistance — verify scheme information with official departments.
          </span>
        </div>
      </header>

      <section
        className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-10 sm:py-8"
        aria-live="polite"
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-5">

          {messages.map((message, index) => (
            <div
              key={message.id ?? `${index}-${message.role}`}
              className={`max-w-[95%] sm:max-w-[78%] ${
                message.role === "user"
                  ? "ml-auto"
                  : "mr-auto"
              }`}
            >
              <div
                className={`rounded-[26px] px-5 py-4 shadow-[0_8px_25px_rgba(180,120,190,0.08)] sm:px-6 sm:py-5 ${
                  message.role === "user"
                    ? "bg-gradient-to-br from-[#bd83d0] to-[#9b7bd7] text-white"
                    : "bg-white text-[#302a3c]"
                }`}
              >
                <p className="whitespace-pre-wrap text-[15px] leading-7 sm:text-[17px]">
                  {message.text}
                </p>

                {message.role === "assistant" && (
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-sm font-medium text-[#9c6bb3]">

                    <button
                      type="button"
                      onClick={() => voice.speak(message.text)}
                      className="inline-flex items-center gap-1 hover:text-[#75458f]"
                    >
                      <Volume2 className="h-4 w-4" />
                      Replay
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        voice.paused
                          ? voice.resume()
                          : voice.pause()
                      }
                      disabled={!voice.speaking && !voice.paused}
                      className="inline-flex items-center gap-1 hover:text-[#75458f] disabled:opacity-40"
                    >
                      {voice.paused ? (
                        <>
                          <Play className="h-4 w-4" />
                          Resume
                        </>
                      ) : (
                        <>
                          <Pause className="h-4 w-4" />
                          Pause
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={voice.stop}
                      disabled={
                        !voice.speaking &&
                        !voice.paused &&
                        !voice.loading
                      }
                      className="inline-flex items-center gap-1 hover:text-red-600 disabled:opacity-40"
                    >
                      <Square className="h-4 w-4" />
                      Stop
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {busy && (
            <div className="mr-auto rounded-2xl bg-white px-5 py-4 text-sm text-[#897b91] shadow-sm">
              Ungal Nanban AI is preparing your answer...
            </div>
          )}

          {/* Scheme cards appear only when the AI returns matching IDs. */}
          {matchedSchemes.length > 0 && (
            <div className="mt-3 grid gap-4">
              <h2 className="font-semibold text-[#493b55]">
                Schemes that may match your situation
              </h2>

              {matchedSchemes.map((scheme, index) => (
                <SchemeCard
                  key={scheme.id}
                  scheme={scheme}
                  index={index}
                />
              ))}
            </div>
          )}

          {micMessage && (
            <p
              className="text-center text-sm text-red-600"
              role="alert"
            >
              {micMessage}
            </p>
          )}
        </div>
      </section>

      <footer className="shrink-0 border-t border-[#eaddec] bg-white/75 px-4 pb-5 pt-4 backdrop-blur-md sm:px-10 sm:pb-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center">

          <button
            type="button"
            onClick={() => {
              speechInput.clearError();

              if (speechInput.listening) {
                speechInput.stop();
              } else {
                void speechInput.start();
              }
            }}
            disabled={
              !conversationId ||
              busy ||
              speechInput.transcribing
            }
            aria-label={
              speechInput.listening
                ? "Stop listening"
                : "Tap to speak"
            }
            className={`flex h-[88px] w-[88px] items-center justify-center rounded-full bg-gradient-to-br from-[#e98bc1] to-[#9875d8] text-white shadow-[0_8px_25px_rgba(165,105,190,0.25)] transition hover:scale-105 disabled:opacity-50 ${
              speechInput.listening
                ? "animate-pulse ring-4 ring-[#e9c8ef]"
                : ""
            }`}
          >
            <Mic className="h-9 w-9" />
          </button>

          <p
            className="mt-3 text-sm font-medium text-[#65576f]"
            role="status"
          >
            {speechInput.listening
              ? "Listening... Tap to stop"
              : speechInput.transcribing
                ? "Understanding your speech..."
                : voice.speaking
                  ? "Speaking..."
                  : voice.loading
                    ? "Preparing voice..."
                    : "Tap to speak"}
          </p>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage();
            }}
            className="mt-4 flex w-full items-center gap-3"
          >
            <button
              type="button"
              aria-label="Focus text input"
              onClick={() => inputRef.current?.focus()}
              className="flex h-10 w-8 shrink-0 items-center justify-center text-[#786a83] transition hover:text-[#a16bb6]"
            >
              <Keyboard className="h-6 w-6" />
            </button>

            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={
                lang === "ta"
                  ? "உங்கள் கேள்வியை இங்கே எழுதுங்கள்..."
                  : "Type your message..."
              }
              disabled={busy || !conversationId}
              className="h-[58px] min-w-0 flex-1 rounded-full border border-[#e5d9e8] bg-white px-5 text-[15px] outline-none transition placeholder:text-[#a59aaa] focus:border-[#c18bd0] focus:ring-2 focus:ring-[#e9d5f0] sm:px-6"
            />

            <button
              type="submit"
              disabled={
                busy ||
                !conversationId ||
                !input.trim()
              }
              aria-label="Send message"
              className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#e98bc1] to-[#9875d8] text-white shadow-sm transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-6 w-6" />
            </button>
          </form>

          {voice.error && (
            <p className="mt-2 text-xs text-[#8b7d91]">
              Audio playback is unavailable. You can still read the answer.
            </p>
          )}
        </div>
      </footer>
    </main>
  );
}

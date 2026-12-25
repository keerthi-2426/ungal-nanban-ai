
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  transcribeSpeech,
  synthesizeSpeech,
} from "@/lib/assistant.functions";
import type { Lang } from "@/lib/i18n";

export type MicError = "denied" | "unsupported" | "failed" | null;

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";

  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)),
    );
  }

  return btoa(binary);
}

export function useSpeechInput(lang: Lang, onFinal: (text: string) => void) {
  const transcribe = useServerFn(transcribeSpeech);

  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<MicError>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cleanupRef = useRef<() => void>(() => {});
  const active = useRef(true);
  const final = useRef(onFinal);
  const transcribingRef = useRef(false);

  final.current = onFinal;

  const stop = useCallback(() => {
    const rec = recorder.current;

    if (rec?.state === "recording") {
      rec.stop();
    }

    cleanupRef.current();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setListening(false);
  }, []);

  const start = useCallback(async () => {
    if (
      recorder.current?.state === "recording" ||
      transcribingRef.current
    ) return;

    setError(null);

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError("unsupported");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (!active.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;

      const supportedTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];

      const mimeType = supportedTypes.find((type) =>
        MediaRecorder.isTypeSupported(type),
      );

      const rec = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );

      recorder.current = rec;

      const chunks: Blob[] = [];

      rec.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };

      rec.onerror = () => {
        if (active.current) setError("failed");
        stop();
      };

      rec.onstop = async () => {
        cleanupRef.current();
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;

        if (!active.current) return;

        setListening(false);

        const audioBlob = new Blob(chunks, {
          type: rec.mimeType || "audio/webm",
        });

        if (!audioBlob.size) {
          setError("failed");
          return;
        }

        transcribingRef.current = true;
        setTranscribing(true);

        try {
          const base64Audio = await blobToBase64(audioBlob);

          const result = await transcribe({
            data: {
              audio: base64Audio,
              mimeType: audioBlob.type.split(";")[0],
              lang,
            },
          });

          if (!active.current) return;

          if (result.ok && result.text.trim()) {
            final.current(result.text.trim());
          } else {
            setError("failed");
          }
        } catch (error) {
          console.error("Speech transcription failed:", error);
          if (active.current) setError("failed");
        } finally {
          transcribingRef.current = false;
          if (active.current) setTranscribing(false);
        }
      };

      rec.start(250);
      setListening(true);

      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;

      context.createMediaStreamSource(stream).connect(analyser);

      const samples = new Uint8Array(analyser.fftSize);

      let heard = false;
      let lastVoice = Date.now();
      const started = Date.now();

      const timer = window.setInterval(() => {
        analyser.getByteTimeDomainData(samples);

        const rms = Math.sqrt(
          samples.reduce(
            (sum, value) => sum + ((value - 128) / 128) ** 2,
            0,
          ) / samples.length,
        );

        if (rms > 0.015) {
          heard = true;
          lastVoice = Date.now();
        }

        if (
          (heard && Date.now() - lastVoice > 3000) ||
          Date.now() - started > 60000
        ) {
          stop();
        }
      }, 150);

      cleanupRef.current = () => {
        window.clearInterval(timer);
        void context.close().catch(() => {});
        cleanupRef.current = () => {};
      };
    } catch (error) {
      console.error("Microphone access failed:", error);

      if (active.current) {
        setError(
          error instanceof DOMException &&
            (error.name === "NotAllowedError" ||
              error.name === "PermissionDeniedError")
            ? "denied"
            : "failed",
        );
      }

      stop();
    }
  }, [lang, stop, transcribe]);

  useEffect(() => {
    active.current = true;

    return () => {
      active.current = false;
      stop();
    };
  }, [stop]);

  return {
    listening,
    transcribing,
    interim: "",
    error,
    start,
    stop,
    clearError: () => setError(null),
  };
}

export function speechChunks(text: string): string[] {
  const sentences = text.match(/[^.!?\n]+[.!?\n]*/g) ?? [text];
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    const words = sentence.trim().split(/\s+/);

    for (const word of words) {
      if (current.length + word.length + 1 > 1500 && current) {
        chunks.push(current.trim());
        current = "";
      }

      current += (current ? " " : "") + word;
    }

    if (current.trim()) {
      chunks.push(current.trim());
      current = "";
    }
  }

  return chunks;
}

export function useSpeechOutput(lang: Lang) {
  const synthesize = useServerFn(synthesizeSpeech);

  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const generation = useRef(0);
  const last = useRef("");

  const stop = useCallback(() => {
    generation.current += 1;

    const audio = audioRef.current;

    if (audio) {
      audio.pause();
      audio.onended = null;
      audio.onerror = null;
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    }

    setSpeaking(false);
    setPaused(false);
    setLoading(false);
  }, []);

  const speak = useCallback(async (text: string) => {
    stop();

    last.current = text;
    setError(false);

    const token = generation.current;
    const chunks = speechChunks(text);

    if (!chunks.length) return;

    setLoading(true);

    try {
      for (const chunk of chunks) {
        if (token !== generation.current) return;
        console.time("TTS generation");
        const result = await synthesize({
         
          data: {
            text: chunk,
            lang,
          },
        });
        console.timeEnd("TTS generation");
        
        if (token !== generation.current) return;

        if (!result.ok || !result.audio) {
          throw new Error("Gemini did not return audio");
        }

        const audio = new Audio(result.audio);
audio.preload = "auto";
audio.playbackRate = 1.2;
audioRef.current = audio;

await new Promise<void>((resolve, reject) => {
  audio.onended = () => resolve();

  audio.onerror = () => {
    reject(new Error("Generated audio playback failed"));
  };

  audio.play()
    .then(() => {
      if (token === generation.current) {
        setSpeaking(true);
        setPaused(false);
        setLoading(false);
      }
    })
    .catch(reject);
});

        if (token !== generation.current) return;

        audioRef.current = null;
      }

      
      if (token === generation.current) {
        setSpeaking(false);
        setPaused(false);
        setLoading(false);
      }
    } catch (error) {
  console.error("Gemini TTS playback failed:", error);

  if (token === generation.current) {
    audioRef.current?.pause();
    audioRef.current = null;

    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text);

      utterance.lang = lang === "ta" ? "ta-IN" : "en-IN";
      utterance.rate = 1.05;

      utterance.onstart = () => {
        setSpeaking(true);
        setLoading(false);
        setError(false);
      };

      utterance.onend = () => {
        setSpeaking(false);
        setPaused(false);
      };

      utterance.onerror = () => {
        setSpeaking(false);
        setError(true);
      };

      window.speechSynthesis.speak(utterance);
    } else {
      setLoading(false);
      setError(true);
    }
  }
}
  }, [lang, stop, synthesize]);

  const pause = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setPaused(true);
    }
  }, []);

  const resume = useCallback(() => {
    if (audioRef.current?.paused) {
      void audioRef.current.play().then(() => {
        setPaused(false);
      }).catch((error) => {
        console.error("Audio resume failed:", error);
        setError(true);
      });
    }
  }, []);

  const replay = useCallback(() => {
    if (last.current) {
      void speak(last.current);
    }
  }, [speak]);

  useEffect(() => stop, [stop]);

  return {
    speaking,
    paused,
    loading,
    error,
    speak,
    stop,
    pause,
    resume,
    replay,
  };
}

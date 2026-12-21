"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceLang = "en" | "ur" | "sd";

export const VOICE_LANG_META: Record<VoiceLang, { label: string; native: string; bcp47: string; fallbackBcp47: string; dir: "ltr" | "rtl" }> = {
  en: { label: "English", native: "English", bcp47: "en-US", fallbackBcp47: "en-US", dir: "ltr" },
  ur: { label: "Urdu", native: "اردو", bcp47: "ur-PK", fallbackBcp47: "en-US", dir: "rtl" },
  sd: { label: "Sindhi", native: "سنڌي", bcp47: "sd-PK", fallbackBcp47: "ur-PK", dir: "rtl" },
};

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Clean text so TTS reads naturally instead of spelling symbols, emojis, or abbreviations. */
function normalizeForSpeech(text: string, lang: VoiceLang): string {
  let clean = text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, " ")
    .replace(/[•*#_`~<>]/g, " ")
    .replace(/[·|—–]+/g, ", ");

  if (lang === "en") {
    clean = clean
      .replace(/\bRs\.?\s*(\d[\d,]*)/gi, "$1 rupees")
      .replace(/\bDr\.\s*/gi, "Doctor ")
      .replace(/\bPKR\b/gi, "rupees")
      .replace(/\bMDV-/gi, "M D V ");
  } else {
    clean = clean
      .replace(/\bRs\.?\s*(\d[\d,]*)/gi, "$1 روپے")
      .replace(/\bDr\.\s*/gi, "ڈاکٹر ")
      .replace(/\bMDV-/gi, "M D V ");
  }

  return clean
    .replace(/\s*,\s*,+/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

function pickBestVoice(lang: VoiceLang): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const findByPrefix = (prefixes: string[]) => {
    for (const p of prefixes) {
      const list = voices.filter((v) => v.lang.toLowerCase().startsWith(p));
      if (list.length) {
        const preferred = list.find((v) => /natural|google|microsoft|aria|jenny|uzma|asad/i.test(v.name));
        return preferred ?? list[0];
      }
    }
    return null;
  };

  if (lang === "sd") {
    return findByPrefix(["sd-pk", "sd", "ur-pk", "ur", "hi-in", "en"]);
  }
  if (lang === "ur") {
    return findByPrefix(["ur-pk", "ur", "hi-in", "en"]);
  }
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  if (!en.length) return null;
  const preferred = [
    /natural/i,
    /google uk english female/i,
    /google us english/i,
    /microsoft (aria|jenny|zira|hazel|samantha)/i,
    /samantha|karen|moira|tessa/i,
  ];
  for (const re of preferred) {
    const match = en.find((v) => re.test(v.name));
    if (match) return match;
  }
  return en.find((v) => v.default) ?? en[0];
}

export function useVoiceAssistant() {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  useEffect(() => {
    setSupported(Boolean(getSpeechCtor()));
    return () => {
      try { recRef.current?.abort?.(); recRef.current?.stop(); } catch { /* ignore */ }
      try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
    setSpeaking(false);
  }, []);

  const speak = useCallback((text: string, enabled = true, lang: VoiceLang = "en") => {
    if (!enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      if (synth.paused) synth.resume();

      const clean = normalizeForSpeech(text, lang);
      if (!clean) return;

      const u = new SpeechSynthesisUtterance(clean);
      const voice = pickBestVoice(lang);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      } else {
        u.lang = VOICE_LANG_META[lang].bcp47;
      }
      u.rate = lang === "en" ? 0.98 : 0.92;
      u.pitch = 1.0;
      u.volume = 1.0;
      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);

      // Tiny delay after cancel() prevents Chrome from dropping the new utterance
      setTimeout(() => {
        try {
          synth.speak(u);
        } catch {
          setSpeaking(false);
        }
      }, 40);
    } catch {
      setSpeaking(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    try { recRef.current?.stop(); } catch { /* ignore */ }
    setListening(false);
  }, []);

  const startListening = useCallback((onResult: (transcript: string) => void, lang: VoiceLang = "en") => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setError("Voice microphone is not supported in this browser. You can tap the big buttons below.");
      return;
    }
    setError(null);
    stopSpeaking();
    try {
      recRef.current?.abort?.();
      recRef.current?.stop();
    } catch { /* ignore */ }

    const runWithCode = (bcp47: string, allowFallback: boolean) => {
      const rec = new Ctor();
      rec.lang = bcp47;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const t = ev.results?.[0]?.[0]?.transcript?.trim() ?? "";
        setListening(false);
        if (t) onResult(t);
      };
      rec.onerror = (ev) => {
        if (ev.error === "language-not-supported" && allowFallback) {
          runWithCode(VOICE_LANG_META[lang].fallbackBcp47, false);
          return;
        }
        setListening(false);
        if (ev.error === "not-allowed") setError("Microphone permission was blocked. Please allow mic access or tap the big buttons below.");
        else if (ev.error === "no-speech") setError("No speech detected. Please tap the mic and speak clearly.");
        else if (ev.error !== "aborted") setError("Could not hear clearly. Please try speaking again or tap a button.");
      };
      rec.onend = () => setListening(false);

      recRef.current = rec;
      setListening(true);
      try {
        rec.start();
      } catch {
        setListening(false);
        setError("Could not start microphone. Please try again.");
      }
    };

    runWithCode(VOICE_LANG_META[lang].bcp47, lang !== "en");
  }, [stopSpeaking]);

  return { supported, listening, speaking, error, setError, startListening, stopListening, speak, stopSpeaking };
}

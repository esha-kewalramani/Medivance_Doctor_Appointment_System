"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  MessageCircle,
  MessageSquareHeart,
  Mic,
  MicOff,
  Phone,
  Pill,
  Stethoscope,
  UserPlus,
  Volume2,
  VolumeX,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import Avatar from "@/components/ui/Avatar";
import { useApp } from "@/hooks/useApp";
import { useVoiceAssistant, VOICE_LANG_META, VoiceLang } from "@/hooks/useVoiceAssistant";
import { addDays, fmtDate, fmtTime, money, todayISO, weekdayOf } from "@/lib/utilities";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { buildWhatsAppMessage, getWhatsAppDirectUrl } from "@/lib/whatsapp/whatsapp";
import { Appointment, Doctor } from "@/types";
import { toast } from "@/components/notifications/alerts";

type Mode = "menu" | "book" | "register" | "records" | "ask";
type BookStep = "symptom" | "doctor" | "date" | "time" | "confirm" | "done";
type RegStep = "name" | "phone" | "gender" | "age" | "pin" | "done";

const PROMPTS: Record<VoiceLang, {
  welcome: string;
  menu: string;
  bookIntro: string;
  guestHint: string;
  listening: string;
  thinking: string;
  speaking: string;
  tapMic: string;
  replay: string;
  sindhiNote: string;
  askIntro: string;
  registerIntro: string;
  confirmWord: string;
}> = {
  en: {
    welcome: "Assalam-o-Alaikum. Tap the big microphone and speak, or tap any big button below.",
    menu: "Main menu. Choose an option.",
    bookIntro: "Tell me how you feel, or say a doctor's name. For example: I have fever, or knee pain.",
    guestHint: "Almost done! Enter your name and phone number, then tap Confirm Booking. No login is required.",
    listening: "Listening... Speak now",
    thinking: "Thinking...",
    speaking: "Speaking...",
    tapMic: "Tap Microphone & Speak",
    replay: "Replay",
    sindhiNote: "",
    askIntro: "Ask me any health question. Tap the microphone and speak.",
    registerIntro: "Let us create your patient account. Step 1: Please say or type your full name.",
    confirmWord: "Say Confirm to book, or tap Back to change.",
  },
  ur: {
    welcome: "السلام علیکم۔ بڑا مائیک دبائیں اور بولیں، یا نیچے دیے گئے بڑے بٹن دبائیں۔",
    menu: "مرکزی مینو۔ کوئی آپشن منتخب کریں۔",
    bookIntro: "اپنی تکلیف بتائیں یا ڈاکٹر کا نام بولیں۔ مثلاً مجھے بخار ہے، یا گھٹنے میں درد ہے۔",
    guestHint: "بس مکمل ہونے والا ہے! اپنا نام اور فون نمبر لکھیں اور کنفرم بکنگ دبائیں۔ لاگ ان ضروری نہیں۔",
    listening: "سن رہا ہوں۔۔۔ اب بولیں",
    thinking: "سوچ رہا ہوں۔۔۔",
    speaking: "بول رہا ہوں۔۔۔",
    tapMic: "مائیک دبائیں اور بولیں",
    replay: "دوبارہ سنیں",
    sindhiNote: "",
    askIntro: "صحت سے متعلق کوئی بھی سوال پوچھیں۔ مائیک دبائیں اور بولیں۔",
    registerIntro: "آئیے آپ کا اکاؤنٹ بناتے ہیں۔ قدم 1: اپنا پورا نام بولیں یا لکھیں۔",
    confirmWord: "بکنگ کے لیے ہاں یا کنفرم بولیں، یا واپس دبائیں۔",
  },
  sd: {
    welcome: "اسلام عليڪم۔ وڏو مائڪ دٻايو ۽ ڳالهايو، يا هيٺ ڏنل وڏا بٽڻ دٻايو۔",
    menu: "مکيه مينيو۔ ڪو به آپشن چونڊيو۔",
    bookIntro: "پنهنجي تڪليف ٻڌايو يا ڊاڪٽر جو نالو ٻڌايو۔ مثال طور: مون کي بخار آهي، يا گوڏي ۾ سور آهي۔",
    guestHint: "بس مڪمل ٿيڻ وارو آهي! پنهنجو نالو ۽ فون نمبر لکو ۽ ڪنفرم بڪنگ دٻايو۔ لاگ ان ضروري ناهي۔",
    listening: "ٻڌي رهيو آهيان۔۔۔ هاڻي ڳالهايو",
    thinking: "سوچي رهيو آهيان۔۔۔",
    speaking: "ڳالهائي رهيو آهيان۔۔۔",
    tapMic: "مائڪ دٻايو ۽ ڳالهايو",
    replay: "ٻيهر ٻڌو",
    sindhiNote: "جيڪڏهن هن فون/ڪمپيوٽر تي سنڌي آواز دستياب نه هجي ته اردو آواز استعمال ٿيندو۔",
    askIntro: "صحت بابت ڪو به سوال پڇو۔ مائڪ دٻايو ۽ ڳالهايو۔",
    registerIntro: "اچو ته اوهان جو اڪائونٽ ٺاهيون۔ قدم 1: پنهنجو پورو نالو ٻڌايو يا لکو۔",
    confirmWord: "بڪنگ لاءِ ها يا ڪنفرم ٻڌايو، يا واپس دٻايو۔",
  },
};

function parseSpokenOrdinal(text: string): number | null {
  const t = text.toLowerCase();
  if (/\b(first|one|1st|1|pehla|pehle|ek)\b|پہلا|پهلا|ایک|پهريون|هڪ/.test(t)) return 0;
  if (/\b(second|two|2nd|2|doosra|doosri|do)\b|دوسرا|دوسری|دو|ٻيو|ٻه/.test(t)) return 1;
  if (/\b(third|three|3rd|3|teesra|teesri|teen)\b|تیسرا|تیسری|تین|ٽيون|ٽي/.test(t)) return 2;
  if (/\b(fourth|four|4th|4|chautha|char)\b|چوتھا|چار|چوٿون|چار/.test(t)) return 3;
  return null;
}

function normalizePhoneSpeech(text: string): string {
  const digits = text.replace(/[^\d+]/g, "");
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return text.trim();
}

function dobFromSpokenAgeOrYear(text: string): string | null {
  const yearMatch = text.match(/\b(19\d{2}|20[0-2]\d)\b/);
  if (yearMatch) return `${yearMatch[1]}-01-01`;
  const ageMatch = text.match(/\b(\d{1,3})\b/);
  if (ageMatch) {
    const yrs = Number(ageMatch[1]);
    if (yrs >= 1 && yrs <= 115) {
      const yr = new Date().getFullYear() - yrs;
      return `${yr}-01-01`;
    }
  }
  return null;
}

/** Accessible Voice-First Care Companion: lets non-literate & accessibility users speak to register, book, and listen to prescriptions/appointments. */
export default function VoiceCareCompanion() {
  const {
    data,
    session,
    user,
    getSlots,
    bookAppointment,
    bookGuestAppointment,
    registerPatient,
    login,
    doctorById,
  } = useApp();

  const { supported, listening, speaking, error: micErr, setError: setMicErr, startListening, stopListening, speak, stopSpeaking } = useVoiceAssistant();

  const [open, setOpen] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [lang, setLang] = useState<VoiceLang>("en");
  const [mode, setMode] = useState<Mode>("menu");
  const [statusMsg, setStatusMsg] = useState(PROMPTS.en.welcome);

  // Booking flow state
  const [bookStep, setBookStep] = useState<BookStep>("symptom");
  const [symptomText, setSymptomText] = useState("");
  const [matchedDocs, setMatchedDocs] = useState<Doctor[]>([]);
  const [pickedDoc, setPickedDoc] = useState<Doctor | null>(null);
  const [pickedDate, setPickedDate] = useState("");
  const [pickedTime, setPickedTime] = useState("");
  const [bookedAppt, setBookedAppt] = useState<Appointment | null>(null);
  const [busyAi, setBusyAi] = useState(false);
  const [bookBusy, setBookBusy] = useState(false);
  const [bookErr, setBookErr] = useState("");
  const [guest, setGuest] = useState({ name: "", phone: "", email: "" });

  // Voice registration state
  const [regStep, setRegStep] = useState<RegStep>("name");
  const [reg, setReg] = useState({ name: "", phone: "", email: "", gender: "" as "" | "Male" | "Female" | "Other", dob: "", password: "" });
  const [regBusy, setRegBusy] = useState(false);
  const [regErr, setRegErr] = useState("");

  // General Ask state
  const [askInput, setAskInput] = useState("");
  const [askReply, setAskReply] = useState("");
  const [askDoctorId, setAskDoctorId] = useState<string | undefined>(undefined);

  const say = useCallback((text: string, overrideLang?: VoiceLang) => {
    const activeLang = overrideLang ?? lang;
    setStatusMsg(text);
    speak(text, voiceOn, activeLang);
  }, [speak, voiceOn, lang]);

  const switchLang = (next: VoiceLang) => {
    setLang(next);
    const greeting = PROMPTS[next].welcome;
    setStatusMsg(greeting);
    speak(greeting, voiceOn, next);
  };

  useEffect(() => {
    const onOpen = () => {
      setOpen(true);
      setMode("menu");
      setMicErr(null);
    };
    window.addEventListener("mdv:voice", onOpen);
    return () => window.removeEventListener("mdv:voice", onOpen);
  }, [setMicErr]);

  const closeModal = () => {
    stopListening();
    stopSpeaking();
    setOpen(false);
  };

  // Available dates for pickedDoc
  const availableDates = useMemo(() => {
    if (!pickedDoc) return [];
    const today = todayISO();
    const out: { date: string; freeCount: number }[] = [];
    for (let i = 0; i < 14 && out.length < 6; i++) {
      const d = addDays(today, i);
      const freeCount = getSlots(pickedDoc.id, d).filter((s) => s.state === "free").length;
      if (freeCount > 0) out.push({ date: d, freeCount });
    }
    return out;
  }, [pickedDoc, getSlots]);

  const freeTimes = useMemo(() => {
    if (!pickedDoc || !pickedDate) return [];
    return getSlots(pickedDoc.id, pickedDate).filter((s) => s.state === "free").map((s) => s.time);
  }, [pickedDoc, pickedDate, getSlots]);

  // Patient appointments & records for voice reader
  const myUpcoming = useMemo(() => {
    if (!session || session.role !== "patient") return [];
    const t = todayISO();
    return data.appointments
      .filter((a) => a.patientId === session.userId && ["pending", "approved"].includes(a.status) && a.date >= t)
      .sort((a, b) => (a.date + a.time > b.date + b.time ? 1 : -1));
  }, [data.appointments, session]);

  const myAppointments = useMemo(() => {
    if (!session || session.role !== "patient") return [];
    return data.appointments
      .filter((a) => a.patientId === session.userId)
      .sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1));
  }, [data.appointments, session]);

  // Helper: call /api/ai/assistant
  const queryAi = useCallback(async (text: string) => {
    setBusyAi(true);
    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: text,
          mode: session?.role === "patient" ? "patient" : "public",
          lang,
          doctors: data.doctors,
          specializations: data.specializations,
        }),
      });
      if (!res.ok) return null;
      return (await res.json()) as { text: string; intent?: string; specialty?: string | null; doctorId?: string };
    } catch {
      return null;
    } finally {
      setBusyAi(false);
    }
  }, [data.doctors, data.specializations, session?.role, lang]);

  // Start modes with spoken prompts
  const enterBook = () => {
    setMode("book");
    setBookStep("symptom");
    setSymptomText("");
    setMatchedDocs([]);
    setPickedDoc(null);
    setPickedDate("");
    setPickedTime("");
    setBookedAppt(null);
    setBookErr("");
    say(PROMPTS[lang].bookIntro);
  };

  const enterRegister = () => {
    setMode("register");
    setRegStep("name");
    setReg({ name: "", phone: "", email: "", gender: "", dob: "", password: "" });
    setRegErr("");
    say(PROMPTS[lang].registerIntro);
  };

  const enterRecords = () => {
    setMode("records");
    if (!session || session.role !== "patient") {
      say("Please sign in as a patient or create an account first so I can read your appointments.");
      return;
    }
    const next = myUpcoming[0];
    const parts: string[] = [`Hello ${user?.name ?? "patient"}.`];
    if (next) {
      const d = doctorById(next.doctorId);
      parts.push(`Your next appointment is with ${d?.name ?? "your doctor"} on ${fmtDate(next.date)} at ${fmtTime(next.time)}, status ${next.status}.`);
    } else {
      parts.push("You have no upcoming appointments.");
    }
    if (myAppointments.length) {
      parts.push(`You have ${myAppointments.length} total appointment${myAppointments.length === 1 ? "" : "s"} in your history.`);
    }
    say(parts.join(" "));
  };

  const enterAsk = () => {
    setMode("ask");
    setAskInput("");
    setAskReply("");
    setAskDoctorId(undefined);
    say(PROMPTS[lang].askIntro);
  };

  // Voice booking step handlers
  const handleSymptomSubmit = async (raw: string) => {
    const t = raw.trim();
    if (!t) return;
    setSymptomText(t);
    const ai = await queryAi(t);
    let list: Doctor[] = [];
    if (ai?.doctorId) {
      const exact = doctorById(ai.doctorId);
      if (exact) list = [exact];
    }
    if (!list.length && ai?.specialty) {
      list = data.doctors.filter((d) => d.specialization === ai.specialty).sort((a, b) => b.rating - a.rating).slice(0, 3);
    }
    if (!list.length) {
      list = [...data.doctors].sort((a, b) => b.rating - a.rating).slice(0, 3);
    }
    setMatchedDocs(list);
    setBookStep("doctor");
    const summary = list.map((d, i) => `Option ${i + 1}: ${d.name}, ${d.specialization}, fee ${d.fee} rupees`).join(". ");
    say(`I found ${list.length} doctors for you. ${summary}. Tap a doctor or say Option 1, 2, or 3.`);
  };

  const pickDoctor = (doc: Doctor) => {
    setPickedDoc(doc);
    setPickedDate("");
    setPickedTime("");
    setBookStep("date");
    const today = todayISO();
    const firstDates: string[] = [];
    for (let i = 0; i < 14 && firstDates.length < 3; i++) {
      const d = addDays(today, i);
      if (getSlots(doc.id, d).some((s) => s.state === "free")) firstDates.push(d);
    }
    if (!firstDates.length) {
      say(`${doc.name} has no free slots in the next two weeks. Please choose another doctor.`);
      return;
    }
    const spoken = firstDates.map((d, i) => `Option ${i + 1}: ${weekdayOf(d)} ${fmtDate(d)}`).join(". ");
    say(`Selected ${doc.name}. Available days: ${spoken}. Tap a day or say Option 1, 2, or 3.`);
  };

  const pickDate = (iso: string) => {
    setPickedDate(iso);
    setPickedTime("");
    setBookStep("time");
    if (!pickedDoc) return;
    const free = getSlots(pickedDoc.id, iso).filter((s) => s.state === "free").map((s) => s.time);
    const spoken = free.slice(0, 4).map((t, i) => `Option ${i + 1}: ${fmtTime(t)}`).join(". ");
    say(`Great, ${fmtDate(iso)}. Available times: ${spoken}. Tap a time or say Option 1, 2, or 3.`);
  };

  const pickTime = (t: string) => {
    setPickedTime(t);
    setBookErr("");
    setBookStep("confirm");
    if (session?.role === "patient") {
      say(`Ready to book ${pickedDoc?.name ?? "doctor"} on ${fmtDate(pickedDate)} at ${fmtTime(t)}. Tap Confirm Booking or say Confirm.`);
    } else {
      say(PROMPTS[lang].guestHint);
    }
  };

  const confirmVoiceBooking = async () => {
    if (!pickedDoc || !pickedDate || !pickedTime || bookBusy) return;
    setBookErr("");

    // Signed-in patient booking
    if (session?.role === "patient") {
      const r = bookAppointment({
        patientId: session.userId,
        doctorId: pickedDoc.id,
        date: pickedDate,
        time: pickedTime,
        reason: symptomText || "Voice-assisted consultation",
      });
      if (!r.ok) {
        setBookErr(r.error);
        say(r.error);
        toast("error", "Booking failed", r.error);
        return;
      }
      setBookedAppt(r.appointment);
      setBookStep("done");
      say(`Appointment booked! Your reference number is ${r.appointment.ref}. ${pickedDoc.name} is confirmed for ${fmtDate(pickedDate)} at ${fmtTime(pickedTime)}.`);
      toast("success", "Booked via Voice AI", r.appointment.ref);
      return;
    }

    // Guest booking (no login required)
    const cleanName = guest.name.trim();
    const cleanPhone = guest.phone.trim();
    const phoneDigits = cleanPhone.replace(/\D/g, "");
    if (cleanName.length < 2) {
      const msg = "Please enter your full name to confirm the booking.";
      setBookErr(msg);
      say(msg);
      return;
    }
    if (phoneDigits.length < 10) {
      const msg = "Please enter a valid phone number with at least 10 digits.";
      setBookErr(msg);
      say(msg);
      return;
    }
    const cleanEmail = guest.email.trim() || `guest.${phoneDigits}@medivance.pk`;

    setBookBusy(true);
    const r = await bookGuestAppointment({
      doctorId: pickedDoc.id,
      date: pickedDate,
      time: pickedTime,
      reason: symptomText || "Voice-assisted consultation",
      guestDetails: {
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
      },
    });
    setBookBusy(false);

    if (!r.ok) {
      setBookErr(r.error);
      say(r.error);
      toast("error", "Booking failed", r.error);
      return;
    }
    setBookedAppt(r.appointment);
    setBookStep("done");
    say(`Appointment confirmed! No login was needed. Your reference number is ${r.appointment.ref}. ${pickedDoc.name} is scheduled for ${fmtDate(pickedDate)} at ${fmtTime(pickedTime)}.`);
    toast("success", "Booked via Voice AI", r.appointment.ref);
  };

  // Voice registration handler
  const completeVoiceRegistration = async (finalPassword: string) => {
    if (!data.settings.allowRegistration) {
      setRegErr("Registration is currently closed by the administrator.");
      say("Registration is currently closed by the administrator.");
      return;
    }
    setRegBusy(true);
    setRegErr("");
    const phoneDigits = reg.phone.replace(/\D/g, "");
    const email = reg.email.trim() || `voice.${phoneDigits || Date.now()}@medivance.pk`;
    const r = await registerPatient({
      name: reg.name.trim(),
      email,
      phone: reg.phone.trim(),
      dob: reg.dob,
      gender: (reg.gender || "Other") as "Male" | "Female" | "Other",
      password: finalPassword,
    });
    if (!r.ok) {
      setRegBusy(false);
      setRegErr(r.error);
      say(`Could not create account: ${r.error}`);
      return;
    }
    if (!isSupabaseConfigured) {
      await login("patient", email, finalPassword, true);
    }
    setRegBusy(false);
    setReg((prev) => ({ ...prev, email, password: finalPassword }));
    setRegStep("done");
    say(`Welcome ${reg.name}! Your MEDIVANCE account is ready. Your login password is ${finalPassword}. You can now book an appointment by voice.`);
    toast("success", "Account created", `Welcome, ${reg.name}!`);
  };

  // Main mic handler depending on active mode/step
  const onMicPress = () => {
    if (listening) {
      stopListening();
      return;
    }
    startListening(async (spokenText) => {
      const lower = spokenText.toLowerCase();
      if (mode === "menu") {
        if (/book|appointment|doctor|pain|fever|bukhar|dard/.test(lower) || /بخار|ڈاکٹر|درد|بک|بکنگ|ڊاڪٽر|سور/.test(spokenText)) { enterBook(); return; }
        if (/register|account|sign\s*up|new/.test(lower) || /اکاؤنٹ|اڪائونٽ|نیا|نئون/.test(spokenText)) { enterRegister(); return; }
        if (/prescription|medicine|history|record|read|my appointment/.test(lower) || /دوا|نسخہ|نسخو|پڑھو|پڙهو/.test(spokenText)) { enterRecords(); return; }
        enterAsk();
        const ai = await queryAi(spokenText);
        if (ai) {
          setAskInput(spokenText);
          setAskReply(ai.text);
          setAskDoctorId(ai.doctorId);
          say(ai.text);
        }
        return;
      }

      if (mode === "ask") {
        setAskInput(spokenText);
        const ai = await queryAi(spokenText);
        if (ai) {
          setAskReply(ai.text);
          setAskDoctorId(ai.doctorId);
          say(ai.text);
        }
        return;
      }

      if (mode === "book") {
        if (bookStep === "symptom") { await handleSymptomSubmit(spokenText); return; }
        if (bookStep === "doctor") {
          const idx = parseSpokenOrdinal(spokenText);
          const byName = matchedDocs.find((d) => lower.includes(d.name.toLowerCase().replace(/^dr\.?\s*/i, "")));
          const chosen = byName ?? (idx !== null ? matchedDocs[idx] : matchedDocs[0]);
          if (chosen) pickDoctor(chosen);
          else say("Please tap one of the doctors on screen or say Option 1.");
          return;
        }
        if (bookStep === "date") {
          const idx = parseSpokenOrdinal(spokenText) ?? (/tomorrow|kal/.test(lower) ? 0 : null);
          const chosen = idx !== null ? availableDates[idx] : availableDates[0];
          if (chosen) pickDate(chosen.date);
          return;
        }
        if (bookStep === "time") {
          const idx = parseSpokenOrdinal(spokenText);
          const chosen = idx !== null ? freeTimes[idx] : freeTimes[0];
          if (chosen) pickTime(chosen);
          return;
        }
        if (bookStep === "confirm") {
          if (/confirm|yes|book|ok|haan|ji/.test(lower) || /ہاں|جی|کنفرم|بک|ها|جي|ڪنفرم/.test(spokenText)) confirmVoiceBooking();
          else say(PROMPTS[lang].confirmWord);
        }
        return;
      }

      if (mode === "register") {
        if (regStep === "name") {
          if (spokenText.trim().length < 3) { say("Please say your full name clearly."); return; }
          setReg((r) => ({ ...r, name: spokenText.trim() }));
          setRegStep("phone");
          say(`Thank you, ${spokenText.trim()}. Step 2: Say or type your phone number.`);
          return;
        }
        if (regStep === "phone") {
          const phone = normalizePhoneSpeech(spokenText);
          if (phone.replace(/\D/g, "").length < 10) { say("That phone number seems short. Please say all 11 digits or type your number."); return; }
          setReg((r) => ({ ...r, phone }));
          setRegStep("gender");
          say("Step 3: Say Male or Female, or tap the button.");
          return;
        }
        if (regStep === "gender") {
          const g = /female|woman|aurat|girl|lady/.test(lower) ? "Female" : /male|man|mard|boy/.test(lower) ? "Male" : "Other";
          setReg((r) => ({ ...r, gender: g }));
          setRegStep("age");
          say(`Selected ${g}. Step 4: How old are you? Say your age, for example 30.`);
          return;
        }
        if (regStep === "age") {
          const dob = dobFromSpokenAgeOrYear(spokenText);
          if (!dob) { say("I did not catch your age. Please say a number like 35, or pick your birth date."); return; }
          setReg((r) => ({ ...r, dob }));
          setRegStep("pin");
          say("Step 5: Tap Auto-Create Easy Password or type your own password to finish.");
          return;
        }
      }
    }, lang);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setMode("menu");
          say(PROMPTS[lang].welcome);
        }}
        className="fixed bottom-[4.5rem] end-4 z-[60] grid h-12 w-12 place-items-center rounded-full border border-primary/40 bg-primary text-primary-fg shadow-glow transition hover:scale-105 hover:brightness-110 focus-visible:outline-offset-4 print:hidden sm:bottom-[5.25rem] sm:end-6"
        aria-label="Open Voice Care Assistant"
        title="Voice AI Assistant"
        aria-haspopup="dialog"
      >
        <Mic className="h-5 w-5" />
        <span className="sr-only">Voice AI</span>
      </button>

      <Modal open={open} onClose={closeModal} title="Voice Care Assistant" wide>
        <div className="space-y-4">
          {/* Top Voice Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-3.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onMicPress}
                className={`grid h-14 w-14 shrink-0 place-items-center rounded-full shadow-lg transition ${
                  listening ? "animate-pulse bg-red-600 text-white" : "bg-primary text-primary-fg hover:scale-105"
                }`}
                aria-label={listening ? "Stop listening" : "Tap and speak"}
              >
                {listening ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
              </button>
              <div className="min-w-0" dir={VOICE_LANG_META[lang].dir}>
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  {listening ? PROMPTS[lang].listening : busyAi ? PROMPTS[lang].thinking : speaking ? PROMPTS[lang].speaking : PROMPTS[lang].tapMic}
                </p>
                <p className="text-sm font-medium text-fg" aria-live="polite">{statusMsg}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Language Switcher: English / Urdu / Sindhi */}
              <div className="inline-flex items-center rounded-full border border-primary/30 bg-surface/60 p-0.5" role="group" aria-label="Voice language">
                {(["en", "ur", "sd"] as VoiceLang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => switchLang(code)}
                    aria-pressed={lang === code}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                      lang === code ? "bg-primary text-primary-fg shadow-sm" : "text-fg/80 hover:text-primary"
                    }`}
                  >
                    {VOICE_LANG_META[code].native}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => speak(statusMsg, true, lang)}
                className="btn-ghost btn-sm"
                title="Replay spoken instruction"
                aria-label="Replay spoken instruction"
              >
                <Volume2 className="h-4 w-4 text-primary" />
                <span className="max-sm:sr-only">{PROMPTS[lang].replay}</span>
              </button>
              {mode !== "menu" && (
                <button
                  type="button"
                  onClick={() => { setMode("menu"); say(PROMPTS[lang].menu); }}
                  className="btn-ghost btn-sm"
                >
                  <ArrowLeft className="h-4 w-4" /> Menu
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (voiceOn) stopSpeaking();
                  setVoiceOn((v) => !v);
                }}
                className="btn-ghost btn-sm"
                aria-pressed={voiceOn}
              >
                {voiceOn ? <Volume2 className="h-4 w-4 text-primary" /> : <VolumeX className="h-4 w-4" />}
                <span>{voiceOn ? "Voice On" : "Voice Off"}</span>
              </button>
            </div>
          </div>

          {lang === "sd" && (
            <p dir="rtl" className="rounded-xl border border-primary/25 bg-primary/5 px-3 py-1.5 text-xs text-fg/80">
              {PROMPTS.sd.sindhiNote}
            </p>
          )}

          {!supported && (
            <p className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn">
              Your browser does not support voice recognition. All large guided buttons and spoken read-back still work.
            </p>
          )}
          {micErr && (
            <p className="rounded-xl border border-bad/40 bg-bad/10 px-3 py-2 text-xs text-bad" role="alert">
              {micErr}
            </p>
          )}

          {/* MAIN ACCESSIBILITY MENU */}
          {mode === "menu" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={enterBook}
                className="card card-hover flex items-center gap-4 border-primary/40 bg-primary/5 p-5 text-left"
              >
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-fg">
                  <CalendarCheck className="h-7 w-7" />
                </span>
                <div>
                  <p className="font-display text-lg font-bold">Book Appointment</p>
                  <p className="text-xs text-muted">Speak your symptom, pick a doctor &amp; confirm by voice</p>
                </div>
              </button>

              <button
                type="button"
                onClick={enterRegister}
                className="card card-hover flex items-center gap-4 border-accent/40 bg-accent/5 p-5 text-left"
              >
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-accent-fg">
                  <UserPlus className="h-7 w-7" />
                </span>
                <div>
                  <p className="font-display text-lg font-bold">Create Account by Voice</p>
                  <p className="text-xs text-muted">No email needed — just say your name, phone &amp; age</p>
                </div>
              </button>

              <button
                type="button"
                onClick={enterRecords}
                className="card card-hover flex items-center gap-4 p-5 text-left"
              >
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-ok/15 text-ok">
                  <Pill className="h-7 w-7" />
                </span>
                <div>
                  <p className="font-display text-lg font-bold">Hear My Appointments</p>
                  <p className="text-xs text-muted">Listen to your upcoming visit &amp; appointment status</p>
                </div>
              </button>

              <button
                type="button"
                onClick={enterAsk}
                className="card card-hover flex items-center gap-4 p-5 text-left"
              >
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
                  <MessageSquareHeart className="h-7 w-7" />
                </span>
                <div>
                  <p className="font-display text-lg font-bold">Ask Health Assistant</p>
                  <p className="text-xs text-muted">Speak in English or Roman Urdu (e.g. bukhar, sar dard)</p>
                </div>
              </button>
            </div>
          )}

          {/* VOICE BOOKING FLOW */}
          {mode === "book" && (
            <div className="space-y-4">
              {bookStep === "symptom" && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold">Tap a common symptom or speak/type what you feel:</p>
                  <div className="flex flex-wrap gap-2">
                    {["Fever & cough", "Heart / chest checkup", "Skin rash", "Knee or back pain", "Child checkup", "Tooth pain"].map((s) => (
                      <button key={s} type="button" onClick={() => handleSymptomSubmit(s)} className="btn-ghost btn-sm !rounded-full">
                        {s}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => { e.preventDefault(); handleSymptomSubmit(symptomText); }}
                    className="flex gap-2"
                  >
                    <input
                      className="input"
                      value={symptomText}
                      onChange={(e) => setSymptomText(e.target.value)}
                      placeholder="Speak or type symptom / doctor name..."
                      aria-label="Symptom or doctor name"
                    />
                    <button className="btn-primary shrink-0" disabled={busyAi || !symptomText.trim()}>Find Doctor</button>
                  </form>
                </div>
              )}

              {bookStep === "doctor" && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold">Tap a doctor (or say Option 1, 2, or 3):</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {matchedDocs.map((d, i) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => pickDoctor(d)}
                        className="card card-hover flex flex-col items-center gap-2 p-4 text-center"
                      >
                        <span className="badge border-primary/40 bg-primary/10 text-primary">Option {i + 1}</span>
                        <Avatar name={d.name} photo={d.photo} size={56} />
                        <p className="font-display text-sm font-bold">{d.name}</p>
                        <p className="text-xs text-muted">{d.specialization}</p>
                        <p className="text-xs font-semibold text-primary">{money(d.fee)}</p>
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setBookStep("symptom")} className="btn-ghost btn-sm">Back</button>
                </div>
              )}

              {bookStep === "date" && pickedDoc && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold">Choose a day for {pickedDoc.name}:</p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {availableDates.map((d, i) => (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() => pickDate(d.date)}
                        className="card card-hover p-3 text-left"
                      >
                        <span className="text-[10px] font-bold uppercase text-primary">Option {i + 1}</span>
                        <p className="font-bold">{weekdayOf(d.date)} · {fmtDate(d.date)}</p>
                        <p className="text-xs text-ok">{d.freeCount} free slots</p>
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setBookStep("doctor")} className="btn-ghost btn-sm">Back</button>
                </div>
              )}

              {bookStep === "time" && pickedDoc && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold">Choose a time on {fmtDate(pickedDate)}:</p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {freeTimes.map((t, i) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => pickTime(t)}
                        className="btn-ghost flex-col !py-3"
                      >
                        <span className="text-[10px] text-primary">#{i + 1}</span>
                        <span className="font-bold">{fmtTime(t)}</span>
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setBookStep("date")} className="btn-ghost btn-sm">Back</button>
                </div>
              )}

              {bookStep === "confirm" && pickedDoc && (
                <div className="space-y-4 rounded-2xl border border-primary/30 bg-primary/5 p-4">
                  <h4 className="font-display text-lg font-bold">Confirm Your Booking</h4>
                  <p className="text-sm">
                    <b>{pickedDoc.name}</b> ({pickedDoc.specialization})<br />
                    {fmtDate(pickedDate)} at {fmtTime(pickedTime)} · Fee {money(pickedDoc.fee)}
                  </p>
                  {(!session || session.role !== "patient") && (
                    <div className="space-y-2.5 rounded-xl border border-primary/30 bg-surface/60 p-3">
                      <p className="text-xs font-semibold text-primary">No login required — enter your details to book as a guest:</p>
                      <input
                        className="input"
                        value={guest.name}
                        onChange={(e) => setGuest((g) => ({ ...g, name: e.target.value }))}
                        placeholder="Full name *"
                        aria-label="Guest full name"
                      />
                      <input
                        className="input"
                        type="tel"
                        value={guest.phone}
                        onChange={(e) => setGuest((g) => ({ ...g, phone: e.target.value }))}
                        placeholder="Phone number (e.g. 03001234567) *"
                        aria-label="Guest phone number"
                      />
                      <input
                        className="input"
                        type="email"
                        value={guest.email}
                        onChange={(e) => setGuest((g) => ({ ...g, email: e.target.value }))}
                        placeholder="Email (optional, for confirmation)"
                        aria-label="Guest email"
                      />
                    </div>
                  )}
                  {bookErr && <p className="err" role="alert">{bookErr}</p>}
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setBookStep("time")} disabled={bookBusy} className="btn-ghost">Back</button>
                    <button
                      type="button"
                      onClick={confirmVoiceBooking}
                      disabled={bookBusy}
                      className="btn-primary flex-1"
                    >
                      <CheckCircle2 className="h-4 w-4" /> {bookBusy ? "Booking..." : "Confirm Booking"}
                    </button>
                  </div>
                </div>
              )}

              {bookStep === "done" && bookedAppt && (
                <div className="space-y-3 rounded-2xl border border-ok/40 bg-ok/10 p-5 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-ok" />
                  <h4 className="font-display text-xl font-bold">Appointment Confirmed!</h4>
                  <p className="text-sm">Reference: <b className="text-primary">{bookedAppt.ref}</b></p>
                  <p className="text-xs text-muted">
                    {pickedDoc?.name} · {fmtDate(bookedAppt.date)} at {fmtTime(bookedAppt.time)}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    <a
                      href={getWhatsAppDirectUrl(
                        guest.phone || user?.phone || "03001234567",
                        buildWhatsAppMessage({
                          to: guest.phone || user?.phone || "03001234567",
                          patientName: guest.name || user?.name || "Patient",
                          doctorName: pickedDoc ? `${pickedDoc.name} (${pickedDoc.specialization})` : undefined,
                          appointmentDate: fmtDate(bookedAppt.date),
                          appointmentTime: fmtTime(bookedAppt.time),
                          type: "CONFIRMATION",
                        }) + `\nReference: ${bookedAppt.ref}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost btn-sm !border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:!bg-emerald-500/10"
                    >
                      <MessageCircle className="h-4 w-4" /> Send WhatsApp
                    </a>
                    {session?.role === "patient" ? (
                      <Link href="/patient/appointments" onClick={closeModal} className="btn-primary btn-sm">My Appointments</Link>
                    ) : (
                      <button type="button" onClick={enterBook} className="btn-primary btn-sm">Book Another</button>
                    )}
                    <button type="button" onClick={() => setMode("menu")} className="btn-ghost btn-sm">Done</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VOICE REGISTRATION FLOW */}
          {mode === "register" && (
            <div className="space-y-4">
              {regErr && <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-xs text-bad">{regErr}</p>}

              {regStep === "name" && (
                <div className="space-y-3">
                  <label className="label" htmlFor="vr-name">Step 1: Full Name</label>
                  <input id="vr-name" className="input" value={reg.name} onChange={(e) => setReg({ ...reg, name: e.target.value })} placeholder="Say or type your full name" />
                  <button
                    type="button"
                    className="btn-primary w-full"
                    disabled={reg.name.trim().length < 3}
                    onClick={() => { setRegStep("phone"); say("Step 2: Say or type your mobile phone number."); }}
                  >
                    Next: Phone Number
                  </button>
                </div>
              )}

              {regStep === "phone" && (
                <div className="space-y-3">
                  <label className="label" htmlFor="vr-phone">Step 2: Mobile Phone Number</label>
                  <input id="vr-phone" className="input" type="tel" value={reg.phone} onChange={(e) => setReg({ ...reg, phone: e.target.value })} placeholder="03001234567" />
                  <p className="text-xs text-muted">No email needed — we create a patient ID from your phone automatically.</p>
                  <div className="flex gap-2">
                    <button type="button" className="btn-ghost" onClick={() => setRegStep("name")}>Back</button>
                    <button
                      type="button"
                      className="btn-primary flex-1"
                      disabled={reg.phone.replace(/\D/g, "").length < 10}
                      onClick={() => { setRegStep("gender"); say("Step 3: Select Male or Female."); }}
                    >
                      Next: Gender
                    </button>
                  </div>
                </div>
              )}

              {regStep === "gender" && (
                <div className="space-y-3">
                  <p className="label">Step 3: Gender</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(["Female", "Male", "Other"] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => { setReg({ ...reg, gender: g }); setRegStep("age"); say("Step 4: Say your age or select your birth date."); }}
                        className="btn-ghost !py-4 font-bold"
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setRegStep("phone")}>Back</button>
                </div>
              )}

              {regStep === "age" && (
                <div className="space-y-3">
                  <label className="label" htmlFor="vr-dob">Step 4: Date of Birth (or say your age)</label>
                  <input id="vr-dob" type="date" className="input" value={reg.dob} max={todayISO()} onChange={(e) => setReg({ ...reg, dob: e.target.value })} />
                  <div className="flex gap-2">
                    <button type="button" className="btn-ghost" onClick={() => setRegStep("gender")}>Back</button>
                    <button
                      type="button"
                      className="btn-primary flex-1"
                      disabled={!reg.dob}
                      onClick={() => { setRegStep("pin"); say("Step 5: Tap Create Account Automatically to finish."); }}
                    >
                      Next: Finish
                    </button>
                  </div>
                </div>
              )}

              {regStep === "pin" && (
                <div className="space-y-3">
                  <label className="label" htmlFor="vr-pw">Step 5: Account Password</label>
                  <input id="vr-pw" className="input" value={reg.password} onChange={(e) => setReg({ ...reg, password: e.target.value })} placeholder="Min 8 characters with letters & numbers" />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-primary flex-1"
                      disabled={regBusy}
                      onClick={() => completeVoiceRegistration(reg.password.length >= 8 ? reg.password : `Care${reg.phone.replace(/\D/g, "").slice(-4) || "2026"}`)}
                    >
                      {regBusy ? "Creating Account..." : "Create Account Automatically"}
                    </button>
                    <button type="button" className="btn-ghost" onClick={() => setRegStep("age")}>Back</button>
                  </div>
                </div>
              )}

              {regStep === "done" && (
                <div className="space-y-3 rounded-2xl border border-ok/40 bg-ok/10 p-5 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-ok" />
                  <h4 className="font-display text-xl font-bold">Account Ready!</h4>
                  <p className="text-sm">Signed in as <b>{reg.name}</b></p>
                  <p className="text-xs text-muted">Login ID: <b>{reg.email}</b> · Password: <b>{reg.password}</b></p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    <button type="button" onClick={enterBook} className="btn-primary btn-sm">Book Appointment Now</button>
                    <Link href="/patient/appointments" onClick={closeModal} className="btn-ghost btn-sm">My Appointments</Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VOICE READER FOR APPOINTMENTS */}
          {mode === "records" && (
            <div className="space-y-3">
              {!session || session.role !== "patient" ? (
                <div className="rounded-2xl border border-line/40 p-5 text-center space-y-3">
                  <p className="text-sm text-muted">Sign in or create a voice account to hear your appointments.</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button type="button" onClick={enterRegister} className="btn-primary btn-sm">Create Account by Voice</button>
                    <Link href="/login/patient" onClick={closeModal} className="btn-ghost btn-sm">Patient Login</Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={enterRecords} className="btn-primary btn-sm">
                      <Volume2 className="h-4 w-4" /> Read Aloud Again
                    </button>
                    <Link href="/patient/appointments" onClick={closeModal} className="btn-ghost btn-sm">
                      <ClipboardList className="h-4 w-4" /> All Appointments ({myUpcoming.length} upcoming)
                    </Link>
                  </div>
                  {myUpcoming[0] && (
                    <div className="rounded-2xl border border-line/40 bg-primary/5 p-4 text-sm space-y-1">
                      <p className="font-bold">Next Visit: {doctorById(myUpcoming[0].doctorId)?.name ?? "Doctor"}</p>
                      <p className="text-xs text-muted">{fmtDate(myUpcoming[0].date)} at {fmtTime(myUpcoming[0].time)} · Status: {myUpcoming[0].status}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* GENERAL ASK MODE */}
          {mode === "ask" && (
            <div className="space-y-3">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!askInput.trim()) return;
                  const ai = await queryAi(askInput);
                  if (ai) {
                    setAskReply(ai.text);
                    setAskDoctorId(ai.doctorId);
                    say(ai.text);
                  }
                }}
                className="flex gap-2"
              >
                <input className="input" value={askInput} onChange={(e) => setAskInput(e.target.value)} placeholder="Ask anything (e.g. 'I have fever' or 'bukhar')..." aria-label="Ask Voice Assistant" />
                <button className="btn-primary shrink-0" disabled={busyAi || !askInput.trim()}>Ask</button>
              </form>
              {askReply && (
                <div className="rounded-2xl border border-line/40 bg-primary/5 p-4 text-sm space-y-3">
                  <p className="whitespace-pre-line">{askReply}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (askDoctorId && doctorById(askDoctorId)) {
                          setMode("book");
                          pickDoctor(doctorById(askDoctorId)!);
                        } else {
                          enterBook();
                        }
                      }}
                      className="btn-primary btn-sm"
                    >
                      <Stethoscope className="h-4 w-4" /> Book Recommended Doctor
                    </button>
                    <a href="tel:115" className="btn-ghost btn-sm text-red-500">
                      <Phone className="h-4 w-4" /> Emergency 115
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}

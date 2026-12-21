"use client";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  FileText,
  Plus,
  Pill,
  Trash2,
  X,
  ShieldCheck,
} from "lucide-react";
import { Prescription, PrescriptionItem, QueueToken } from "@/types";
import { useApp } from "@/hooks/useApp";
import { toast } from "@/components/notifications/alerts";
import { addDays, fmtDate, todayISO } from "@/lib/utilities";
import { createLabOrder, createPharmacyOrderFromRx, LAB_TEST_CATALOG } from "@/lib/clinicOps";

interface DoctorPrescriptionModalProps {
  token?: QueueToken | null;
  appointmentId?: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  open: boolean;
  onClose: () => void;
  onSuccess: (prescription: Prescription) => void;
}

const COMMON_DRUGS: Array<{ name: string; dosage: string; frequency: string; duration: string; instructions: string }> = [
  { name: "Augmentin (Amoxicillin/Clav)", dosage: "625mg", frequency: "Twice daily (1-0-1)", duration: "5 Days", instructions: "After meals" },
  { name: "Panadol (Paracetamol)", dosage: "500mg", frequency: "Thrice daily (1-1-1)", duration: "3 Days", instructions: "For fever/pain" },
  { name: "Omeprazole (Risek)", dosage: "20mg", frequency: "Once daily (1-0-0)", duration: "14 Days", instructions: "30 mins before breakfast" },
  { name: "Cetirizine (Zyrtec)", dosage: "10mg", frequency: "Once at night (0-0-1)", duration: "7 Days", instructions: "Before sleep" },
  { name: "Brufen (Ibuprofen)", dosage: "400mg", frequency: "Twice daily (1-0-1)", duration: "3 Days", instructions: "After food" },
];

const ALLERGY_FAMILIES: Record<string, string[]> = {
  penicillin: ["penicillin", "amoxicillin", "augmentin", "ampicillin", "amoxil", "co-amoxiclav", "clavulanate", "piperacillin"],
  nsaid: ["nsaid", "aspirin", "ibuprofen", "brufen", "naproxen", "diclofenac", "voltral", "ponstan", "mefenamic", "ketorolac"],
  aspirin: ["aspirin", "disprin", "ibuprofen", "brufen", "nsaid"],
  ibuprofen: ["ibuprofen", "brufen", "naproxen", "diclofenac", "nsaid"],
  sulfa: ["sulfa", "sulfonamide", "bactrim", "septrin", "sulfamethoxazole", "cotrimoxazole", "sulfasalazine"],
  cephalosporin: ["cephalosporin", "cefixime", "cefuroxime", "ceftriaxone", "rocephin", "cephalexin", "velosef"],
  paracetamol: ["paracetamol", "acetaminophen", "panadol", "calpol", "tylenol", "disprol"],
  acetaminophen: ["acetaminophen", "paracetamol", "panadol", "calpol", "tylenol"],
};

function parseAllergyList(raw: string): string[] {
  if (!raw) return [];
  const lower = raw.toLowerCase();
  if (/nkda|no known|none\b|nil\b|n\/a/.test(lower) && !/,|and|;/.test(lower)) return [];
  return raw
    .split(/[,;/\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3 && !/^(nkda|none|no|nil|n\/a|no known.*)$/i.test(s));
}

function findAllergyConflict(medName: string, allergies: string[]): string | null {
  const name = medName.toLowerCase().trim();
  if (!name || !allergies.length) return null;
  for (const allergy of allergies) {
    const a = allergy.toLowerCase();
    if (name.includes(a) || a.includes(name)) return allergy;
    for (const [family, members] of Object.entries(ALLERGY_FAMILIES)) {
      const allergyInFamily = a.includes(family) || members.some((m) => a.includes(m));
      const medInFamily = members.some((m) => name.includes(m));
      if (allergyInFamily && medInFamily) return `${allergy} (cross-reactive ${family} class)`;
    }
  }
  return null;
}

export default function DoctorPrescriptionModal({
  token,
  appointmentId,
  patientId,
  patientName,
  doctorId,
  doctorName,
  open,
  onClose,
  onSuccess,
}: DoctorPrescriptionModalProps) {
  const { addPrescription, data, notify } = useApp();

  const [diagnosis, setDiagnosis] = useState(token?.triageBrief?.chiefComplaint || "Acute symptomatic evaluation");
  const [medications, setMedications] = useState<PrescriptionItem[]>([
    { name: "Augmentin", dosage: "625mg", frequency: "Twice daily (1-0-1)", duration: "5 Days", instructions: "After meals" },
  ]);
  const [instructions, setInstructions] = useState("Drink plenty of warm water. Rest adequately and return for review if symptoms persist.");
  const [allergyOverride, setAllergyOverride] = useState(false);
  const [selectedLabTests, setSelectedLabTests] = useState<string[]>([]);
  const [followUpDate, setFollowUpDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Gather recorded allergies from active queue token + patient's appointment triage briefs
  const recordedAllergiesRaw = (() => {
    const sources: string[] = [];
    if (token?.triageBrief?.allergies) sources.push(token.triageBrief.allergies);
    for (const ap of data.appointments || []) {
      const matchAppt = (appointmentId && ap.id === appointmentId) || (ap.patientId === patientId);
      if (matchAppt && ap.triageBrief?.allergies) sources.push(ap.triageBrief.allergies);
    }
    const unique = Array.from(new Set(sources.map((s) => s.trim()).filter(Boolean)));
    return unique.join(", ");
  })();
  const allergyList = parseAllergyList(recordedAllergiesRaw);
  const conflicts = medications
    .map((m, idx) => ({ idx, name: m.name.trim(), conflict: findAllergyConflict(m.name, allergyList) }))
    .filter((c): c is { idx: number; name: string; conflict: string } => Boolean(c.conflict));

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close on Escape key press
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const handleAddMedication = () => {
    setMedications((prev) => [
      ...prev,
      { name: "", dosage: "", frequency: "Twice daily (1-0-1)", duration: "5 Days", instructions: "After meals" },
    ]);
  };

  const handleRemoveMedication = (idx: number) => {
    setMedications((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateMed = (idx: number, field: keyof PrescriptionItem, val: string) => {
    setMedications((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m))
    );
  };

  const addPresetDrug = (drug: typeof COMMON_DRUGS[0]) => {
    setMedications((prev) => [...prev, { ...drug }]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validMeds = medications.filter((m) => m.name.trim().length > 0);
    if (validMeds.length === 0) {
      toast("error", "Add Medications", "Please add at least one medication to the prescription.");
      return;
    }
    if (conflicts.length > 0 && !allergyOverride) {
      toast("error", "Allergy Conflict Detected", "Review the allergy warning or check the override box to continue.");
      return;
    }

    setLoading(true);
    const randomSeq = Math.floor(1000 + Math.random() * 9000);
    const rxNumber = `RX-${new Date().getFullYear()}-${randomSeq}`;

    const finalInstructions = followUpDate
      ? `${instructions.trim()}\nFollow-up visit scheduled for ${fmtDate(followUpDate)}.`
      : instructions;

    const res = addPrescription({
      rxNumber,
      appointmentId: appointmentId || token?.appointmentId,
      patientId,
      doctorId,
      doctorName,
      diagnosis,
      date: todayISO(),
      medications: validMeds,
      instructions: finalInstructions,
    });

    setLoading(false);
    if (res.ok && res.prescription) {
      // Step 8: Automatically dispatch direct Pharmacy & Lab orders
      createPharmacyOrderFromRx({
        patientId,
        patientName,
        doctorName,
        appointmentId: appointmentId || token?.appointmentId,
        rxNumber,
        medications: validMeds,
      });
      if (selectedLabTests.length > 0) {
        createLabOrder({
          patientId,
          patientName,
          doctorName,
          appointmentId: appointmentId || token?.appointmentId,
          rxNumber,
          testIds: selectedLabTests,
        });
      }
      if (followUpDate) {
        notify({
          role: "patient",
          userId: patientId,
          title: "Follow-Up Visit Scheduled",
          body: `${doctorName} scheduled your follow-up visit for ${fmtDate(followUpDate)}. Ref: ${rxNumber}.`,
        });
        const pat = data.patients.find((p) => p.id === patientId);
        if (pat?.email && !/@guest\.medivance\.pk$|^voice\.|^walkin\./i.test(pat.email)) {
          void fetch("/api/notify/email", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              to: pat.email,
              subject: `Follow-Up Visit Reminder (${fmtDate(followUpDate)}) — MEDIVANCE`,
              patientName: pat.name || patientName,
              doctorName,
              appointmentDate: followUpDate,
              appointmentTime: "As scheduled",
              type: "REMINDER_24H",
              message: `Your doctor ${doctorName} has scheduled a follow-up consultation for ${fmtDate(followUpDate)} (Ref: ${rxNumber}). Please book your preferred slot on MEDIVANCE.`,
            }),
          }).catch(() => {});
        }
      }
      toast("success", "Prescription Issued", `Rx #${rxNumber} sent directly to Pharmacy${selectedLabTests.length ? " & Lab" : ""}${followUpDate ? ` • Follow-up ${fmtDate(followUpDate)}` : ""}.`);
      onSuccess(res.prescription);
      onClose();
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] overflow-y-auto bg-slate-950/80 backdrop-blur-md p-3 sm:p-4 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl backdrop-blur-2xl transition-all dark:border-cyan-500/40 dark:bg-[#06152b] dark:text-slate-100 my-auto animate-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header with Prominent Close Button */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-cyan-500/20">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-700 dark:bg-cyan-950/80 dark:border dark:border-cyan-400/40 dark:text-cyan-300">
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                Write Smart Digital Prescription
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                For: <strong className="text-teal-700 dark:text-cyan-400">{patientName}</strong> • Attending: {doctorName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 py-1 px-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:border-cyan-500/30 dark:bg-[#081f3d] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white text-xs font-semibold transition active:scale-[0.98]"
            title="Close without issuing (Esc)"
          >
            <X className="h-4 w-4" />
            <span>Close (Esc)</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">

          {/* Recorded Patient Allergies & Live Conflict Safety Warning (#7) */}
          {allergyList.length > 0 && (
            <div
              className={`rounded-xl border px-3 py-2.5 text-xs ${
                conflicts.length > 0
                  ? "border-rose-500/60 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                  : "border-amber-400/50 bg-amber-500/10 text-amber-900 dark:text-amber-200"
              }`}
              role="alert"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${conflicts.length > 0 ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"}`} />
                <div className="space-y-1">
                  <p className="font-bold">
                    {conflicts.length > 0
                      ? `Allergy Conflict Detected (${conflicts.length})`
                      : "Patient Recorded Allergies"}
                  </p>
                  <p>On file: <strong>{allergyList.join(", ")}</strong></p>
                  {conflicts.length > 0 && (
                    <ul className="list-disc pl-4 space-y-0.5 font-medium">
                      {conflicts.map((c) => (
                        <li key={c.idx}>
                          <strong>{c.name}</strong> conflicts with <strong>{c.conflict}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                  {conflicts.length > 0 && (
                    <label className="mt-1.5 flex items-center gap-2 cursor-pointer font-semibold">
                      <input
                        type="checkbox"
                        checked={allergyOverride}
                        onChange={(e) => setAllergyOverride(e.target.checked)}
                        className="h-3.5 w-3.5 accent-rose-600"
                      />
                      <span>I acknowledge this allergy warning and clinically override it.</span>
                    </label>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Diagnosis Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Clinical Diagnosis
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Acute Bronchitis, Type 2 Diabetes, Migraine"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              className="w-full h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-cyan-600 focus:bg-white dark:border-[#153457] dark:bg-[#040f21] dark:text-white"
            />
          </div>

          {/* Quick-Add Formulary Pill Buttons */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
              + Fast Formulary Presets (1-Click Add):
            </label>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_DRUGS.map((d) => (
                <button
                  key={d.name}
                  type="button"
                  onClick={() => addPresetDrug(d)}
                  className="py-1 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-[10.5px] font-medium text-slate-700 hover:bg-teal-50 hover:border-teal-300 dark:border-[#153457] dark:bg-[#081a33] dark:text-slate-300 dark:hover:border-cyan-400"
                >
                  + {d.name} ({d.dosage})
                </button>
              ))}
            </div>
          </div>

          {/* Prescription Medicines List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>Medications List ({medications.length})</span>
              <button
                type="button"
                onClick={handleAddMedication}
                className="text-teal-700 dark:text-cyan-400 flex items-center gap-1 hover:underline text-[11px]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Medication
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {medications.map((m, idx) => {
                const rowConflict = findAllergyConflict(m.name, allergyList);
                return (
                <div
                  key={idx}
                  className={`p-2.5 rounded-xl border space-y-2 ${
                    rowConflict
                      ? "border-rose-500/70 bg-rose-500/10"
                      : "border-slate-200 bg-slate-50/70 dark:border-cyan-500/20 dark:bg-[#040f21]/80"
                  }`}
                >
                  <div className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      placeholder="Medicine Name"
                      value={m.name}
                      onChange={(e) => updateMed(idx, "name", e.target.value)}
                      className="col-span-5 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#071933] dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Dosage (e.g. 500mg)"
                      value={m.dosage}
                      onChange={(e) => updateMed(idx, "dosage", e.target.value)}
                      className="col-span-3 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#071933] dark:text-white"
                    />
                    <select
                      value={m.frequency}
                      onChange={(e) => updateMed(idx, "frequency", e.target.value)}
                      className="col-span-3 h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#071933] dark:text-white"
                    >
                      <option value="Twice daily (1-0-1)">Twice (1-0-1)</option>
                      <option value="Once daily (1-0-0)">Once (1-0-0)</option>
                      <option value="Thrice daily (1-1-1)">Thrice (1-1-1)</option>
                      <option value="At night (0-0-1)">Night (0-0-1)</option>
                      <option value="As needed (SOS)">SOS (As needed)</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemoveMedication(idx)}
                      className="col-span-1 grid place-items-center text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Duration (e.g. 5 Days)"
                      value={m.duration}
                      onChange={(e) => updateMed(idx, "duration", e.target.value)}
                      className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-900 dark:border-slate-700 dark:bg-[#071933] dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Advice (e.g. After meals)"
                      value={m.instructions || ""}
                      onChange={(e) => updateMed(idx, "instructions", e.target.value)}
                      className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-900 dark:border-slate-700 dark:bg-[#071933] dark:text-white"
                    />
                  </div>
                  {rowConflict && (
                    <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-300 flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Conflicts with recorded allergy: {rowConflict}
                    </p>
                  )}
                </div>
                );
              })}
            </div>
          </div>

          {/* Optional Lab Test Orders (Step 8: direct to Lab) */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
              Optional Lab Test Orders (sent directly to Lab):
            </label>
            <div className="flex flex-wrap gap-1.5">
              {LAB_TEST_CATALOG.map((t) => {
                const on = selectedLabTests.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setSelectedLabTests((prev) =>
                        prev.includes(t.id) ? prev.filter((x) => x !== t.id) : [...prev, t.id]
                      )
                    }
                    className={`py-1 px-2.5 rounded-lg border text-[10.5px] font-medium transition ${
                      on
                        ? "border-cyan-500 bg-cyan-500/20 text-cyan-800 dark:text-cyan-200"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-cyan-400 dark:border-[#153457] dark:bg-[#081a33] dark:text-slate-300"
                    }`}
                  >
                    {on ? "✓ " : "+ "}{t.name} (Rs {t.price})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Follow-Up Reminder Scheduler (Step 11) */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Schedule Follow-Up Reminder (Optional):
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {[7, 14, 30].map((days) => {
                const target = addDays(todayISO(), days);
                const on = followUpDate === target;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setFollowUpDate(on ? "" : target)}
                    className={`py-1 px-2.5 rounded-lg border text-[10.5px] font-medium transition ${
                      on
                        ? "border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-400 dark:border-[#153457] dark:bg-[#081a33] dark:text-slate-300"
                    }`}
                  >
                    +{days} days
                  </button>
                );
              })}
              <input
                type="date"
                min={todayISO()}
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                aria-label="Follow-up date"
                className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-900 dark:border-slate-700 dark:bg-[#071933] dark:text-white"
              />
            </div>
          </div>

          {/* Doctor Advice Textarea */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Dietary Advice & Special Instructions
            </label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 outline-none focus:border-cyan-600 focus:bg-white dark:border-[#153457] dark:bg-[#040f21] dark:text-white"
            />
          </div>

          {/* Submit & Cancel Action Buttons */}
          <div className="pt-3 flex flex-col-reverse sm:flex-row items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full sm:w-auto px-4 h-10 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-100 dark:border-cyan-500/30 dark:bg-[#071d38] dark:text-slate-300 dark:hover:bg-[#0a274c] transition active:scale-[0.98]"
            >
              Cancel / Close for Now
            </button>
            <button
              type="submit"
              disabled={loading}
              className="w-full flex-1 h-10 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-700 to-cyan-700 text-white text-xs sm:text-sm font-bold shadow-md hover:brightness-105 active:scale-[0.99] transition disabled:opacity-70 dark:from-[#0072ff] dark:to-[#00b4d8] dark:shadow-[0_0_20px_rgba(0,180,216,0.4)]"
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Generating Verified Prescription...
                </span>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>Issue & Cryptographically Sign Prescription</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

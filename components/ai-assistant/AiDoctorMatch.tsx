"use client";
import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { suggestSpecialization } from "@/lib/ai/simulated";
import { useApp } from "@/hooks/useApp";

// Simulated "intelligent doctor search": keyword matching, clearly labelled as a demo.
export default function AiDoctorMatch({ onPick, embedded = false }: { onPick: (spec: string) => void; embedded?: boolean }) {
  const { data } = useApp();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ spec: string | null; asked: string } | null>(null);

  const run = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setResult(null);
    setTimeout(() => { setResult({ spec: suggestSpecialization(text, data.specializations), asked: text }); setBusy(false); }, 700);
  };

  return (
    <div className={embedded ? "" : "card p-3 sm:p-4"}>
      <form onSubmit={run} className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent/20 text-accent"><Sparkles className="h-3.5 w-3.5" /></span>
          <span className="font-display text-sm font-semibold whitespace-nowrap">AI Match</span>
        </div>
        <input className="input !py-1.5 text-sm flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder='Describe symptoms (e.g. "knee pain", "skin rash")' aria-label="Describe your need" />
        <button className="btn-primary btn-sm shrink-0 !py-1.5" disabled={busy}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Suggest</button>
      </form>
      {result && (
        <div className="mt-2 animate-pop rounded-lg border border-line/50 bg-primary/5 px-3 py-1.5 text-xs">
          {result.spec ? (
            <p>Suggested: <button onClick={() => onPick(result.spec!)} className="badge cursor-pointer border-primary/40 bg-primary/15 text-primary hover:bg-primary hover:text-primary-fg">{result.spec} — show doctors</button></p>
          ) : <p>No exact match — try different words or browse all doctors.</p>}
        </div>
      )}
    </div>
  );
}

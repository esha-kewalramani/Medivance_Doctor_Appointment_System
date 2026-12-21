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
    <div className={embedded ? "" : "card p-4 sm:p-5"}>
      <form onSubmit={run} className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 shrink-0">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/20 text-accent"><Sparkles className="h-4 w-4" /></span>
          <div className="leading-tight">
            <h3 className="font-display text-sm font-semibold">AI Doctor Match</h3>
            <p className="text-[11px] text-muted">Describe your symptoms</p>
          </div>
        </div>
        <input className="input flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder='e.g. "knee pain when walking" or "itchy skin rash"' aria-label="Describe your need" />
        <button className="btn-primary shrink-0" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Suggest</button>
      </form>
      {result && (
        <div className="mt-2.5 animate-pop rounded-xl border border-line/50 bg-primary/5 p-2.5 text-sm">
          {result.spec ? (
            <p>Suggested specialization: <button onClick={() => onPick(result.spec!)} className="badge cursor-pointer border-primary/40 bg-primary/15 text-primary hover:bg-primary hover:text-primary-fg">{result.spec} - show doctors</button></p>
          ) : <p>I could not match that to a specialization. Try different words or browse all doctors.</p>}
        </div>
      )}
    </div>
  );
}

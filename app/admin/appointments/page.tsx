"use client";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Eye, MessageCircle, Plus, RotateCcw, Search } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Modal from "@/components/ui/Modal";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { useApp } from "@/hooks/useApp";
import { useLiveQueue } from "@/hooks/useLiveQueue";
import { useQueryParam } from "@/hooks/useQueryParam";
import { toast } from "@/components/notifications/alerts";
import { fmtDate, fmtTime, money, todayISO } from "@/lib/utilities";
import { buildWhatsAppMessage, getWhatsAppDirectUrl } from "@/lib/whatsapp/whatsapp";
import { AppointmentStatus } from "@/types";

const STATUSES: AppointmentStatus[] = ["pending", "approved", "completed", "rejected", "cancelled"];

export default function AdminAppointmentsPage() {
  const { data, doctorById, patientById, setStatus, getSlots, bookGuestAppointment } = useApp();
  const { tokens, checkInByAppointment } = useLiveQueue();
  const qp = useQueryParam("q");
  const [q, setQ] = useState("");
  const [date, setDate] = useState("");
  const [doctor, setDoctor] = useState("all");
  const [patient, setPatient] = useState("all");
  const [status, setSt] = useState("all");
  const [viewId, setViewId] = useState<string | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bChannel, setBChannel] = useState<"Reception" | "Phone">("Reception");
  const [bDoctor, setBDoctor] = useState("");
  const [bDate, setBDate] = useState(todayISO());
  const [bTime, setBTime] = useState("");
  const [bName, setBName] = useState("");
  const [bPhone, setBPhone] = useState("");
  const [bEmail, setBEmail] = useState("");
  const [bReason, setBReason] = useState("");
  const [bBusy, setBBusy] = useState(false);
  const [bErr, setBErr] = useState("");
  useEffect(() => { if (qp) setQ(qp); }, [qp]);
  const text = q.toLowerCase();

  const availSlots = useMemo(
    () => (bDoctor && bDate ? getSlots(bDoctor, bDate) : []),
    [bDoctor, bDate, getSlots]
  );

  // Live patient lookup by phone or email for Step 2: Registration
  const matchedPatient = useMemo(() => {
    const digits = bPhone.replace(/\D/g, "");
    const pKey = digits.length >= 10 ? digits.slice(-10) : "";
    const mail = bEmail.trim().toLowerCase();
    if (!pKey && !mail) return undefined;
    return data.patients.find(
      (p) =>
        (mail && p.email.toLowerCase() === mail) ||
        (pKey && p.phone.replace(/\D/g, "").slice(-10) === pKey)
    );
  }, [bPhone, bEmail, data.patients]);

  const openReceptionModal = () => {
    setBDoctor(data.doctors[0]?.id ?? "");
    setBDate(todayISO());
    setBTime("");
    setBName("");
    setBPhone("");
    setBEmail("");
    setBReason("");
    setBErr("");
    setBookingOpen(true);
  };

  const submitReceptionBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bBusy) return;
    setBErr("");
    const cleanName = bName.trim();
    const cleanPhone = bPhone.trim();
    const digits = cleanPhone.replace(/\D/g, "");
    if (!bDoctor || !bDate || !bTime) { setBErr("Please select a doctor, date, and free time slot."); return; }
    if (cleanName.length < 2) { setBErr("Please enter the patient's full name."); return; }
    if (digits.length < 10) { setBErr("Please enter a valid phone number (at least 10 digits)."); return; }

    setBBusy(true);
    const res = await bookGuestAppointment({
      doctorId: bDoctor,
      date: bDate,
      time: bTime,
      reason: `[${bChannel}] ${bReason.trim() || "Walk-in / phone consultation"}`,
      guestDetails: {
        name: cleanName,
        phone: cleanPhone,
        email: bEmail.trim() || `walkin.${digits}@medivance.pk`,
      },
    });
    setBBusy(false);

    if (!res.ok) {
      setBErr(res.error);
      toast("error", "Could not book slot", res.error);
      return;
    }
    toast("success", `${bChannel} booking confirmed`, `Ref ${res.appointment.ref} • ${fmtDate(bDate)} at ${fmtTime(bTime)}`);
    setBookingOpen(false);
  };

  const rows = useMemo(() => data.appointments
    .filter((a) => (!date || a.date === date) && (doctor === "all" || a.doctorId === doctor) && (patient === "all" || a.patientId === patient) && (status === "all" || a.status === status)
      && (!text || `${a.ref} ${a.reason} ${doctorById(a.doctorId)?.name ?? ""} ${patientById(a.patientId)?.name ?? ""}`.toLowerCase().includes(text)))
    .sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1)), [data.appointments, date, doctor, patient, status, text, doctorById, patientById]);
  const view = data.appointments.find((a) => a.id === viewId);
  const reset = () => { setQ(""); setDate(""); setDoctor("all"); setPatient("all"); setSt("all"); };

  const change = (id: string, s: AppointmentStatus) => { const r = setStatus(id, s); if (!r.ok) toast("error", "Status not changed", r.error); else toast("success", "Status updated", `Appointment marked as ${s}.`); };

  return (
    <>
      <PageHeader
        title="All appointments"
        subtitle={`${rows.length} of ${data.appointments.length} appointments shown`}
        actions={
          <button type="button" className="btn-primary btn-sm" onClick={openReceptionModal}>
            <Plus className="h-4 w-4" /> New Reception / Phone Booking
          </button>
        }
      />
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="relative sm:col-span-2 xl:col-span-2"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input className="input pl-9" placeholder="Search reference, patient, doctor" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search appointments" /></div>
        <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Filter by date" />
        <select className="input" value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Filter by doctor"><option value="all">All doctors</option>{data.doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <select className="input" value={patient} onChange={(e) => setPatient(e.target.value)} aria-label="Filter by patient"><option value="all">All patients</option>{data.patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <div className="flex gap-2"><select className="input flex-1" value={status} onChange={(e) => setSt(e.target.value)} aria-label="Filter by status"><option value="all">All statuses</option>{STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}</select>
          <button className="btn-ghost shrink-0" onClick={reset} aria-label="Reset filters"><RotateCcw className="h-4 w-4" /></button></div>
      </div>
      <div className="card table-wrap">
        {rows.length === 0 ? <EmptyState title="No appointments match" text="Adjust or reset the filters." /> : (
          <table className="table">
            <thead><tr><th>Reference</th><th>Patient</th><th>Doctor</th><th>Date & time</th><th>Status</th><th>Queue / Token</th><th>Manage</th><th /></tr></thead>
            <tbody>{rows.map((a) => {
              const tk = tokens.find((t) => t.appointmentId === a.id);
              const canCheckIn = ["pending", "approved"].includes(a.status);
              return (
              <tr key={a.id}>
                <td className="font-semibold">{a.ref}</td><td>{patientById(a.patientId)?.name ?? "Removed"}</td><td>{doctorById(a.doctorId)?.name ?? "Removed"}</td>
                <td>{fmtDate(a.date)}<div className="text-xs text-muted">{fmtTime(a.time)}</div></td><td><StatusBadge status={a.status} /></td>
                <td>
                  {tk && tk.arrivedStatus === "in_lobby" ? (
                    <span className="badge border-emerald-400/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5" /> #{tk.tokenNumber} In Lobby
                    </span>
                  ) : canCheckIn ? (
                    <button
                      type="button"
                      className="btn-ghost btn-sm text-xs"
                      onClick={() => {
                        const res = checkInByAppointment(a.id);
                        if (res) toast("success", "Patient Checked In", `Token #${res.tokenNumber} issued & live queue updated.`);
                      }}
                    >
                      Check In / Token
                    </button>
                  ) : (
                    <span className="text-xs text-muted">—</span>
                  )}
                </td>
                <td><select className="input !py-1.5 text-xs capitalize" value={a.status} onChange={(e) => change(a.id, e.target.value as AppointmentStatus)} aria-label={`Change status of ${a.ref}`}>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select></td>
                <td><button className="btn-ghost btn-sm" onClick={() => setViewId(a.id)} aria-label={`View ${a.ref}`}><Eye className="h-4 w-4" /></button></td>
              </tr>
              );
            })}</tbody>
          </table>)}
      </div>
      <Modal open={!!view} onClose={() => setViewId(null)} title="Appointment details">
        {view && (() => { const d = doctorById(view.doctorId); const p = patientById(view.patientId); return (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {[["Reference", view.ref], ["Status", ""], ["Patient", p ? `${p.name} (${p.phone})` : "Removed"], ["Doctor", d ? `${d.name} - ${d.specialization}` : "Removed"], ["Date", fmtDate(view.date)], ["Time", fmtTime(view.time)], ["Fee", d ? money(d.fee) : "-"], ["Booked on", fmtDate(view.createdAt.slice(0, 10))]].map(([k, v]) => (
              <div key={k}><dt className="text-xs uppercase text-muted">{k}</dt><dd className="font-semibold">{k === "Status" ? <StatusBadge status={view.status} /> : v}</dd></div>))}
            <div className="sm:col-span-2"><dt className="text-xs uppercase text-muted">Reason for visit</dt><dd className="font-semibold">{view.reason}</dd></div>
            {p?.phone && d && (
              <div className="sm:col-span-2 pt-2 border-t border-line/40 flex justify-end">
                <a
                  href={getWhatsAppDirectUrl(
                    p.phone,
                    buildWhatsAppMessage({
                      to: p.phone,
                      patientName: p.name,
                      doctorName: `${d.name} (${d.specialization})`,
                      appointmentDate: fmtDate(view.date),
                      appointmentTime: fmtTime(view.time),
                      type: "CONFIRMATION",
                    }) + `\nReference: ${view.ref}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost btn-sm !border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:!bg-emerald-500/10"
                >
                  <MessageCircle className="h-4 w-4" /> Send WhatsApp Confirmation
                </a>
              </div>
            )}
          </dl>); })()}
      </Modal>
      <Modal open={bookingOpen} onClose={() => !bBusy && setBookingOpen(false)} title="New Reception / Phone Booking" wide>
        <form onSubmit={submitReceptionBooking} className="space-y-4">
          <div className="flex gap-2">
            {(["Reception", "Phone"] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setBChannel(ch)}
                aria-pressed={bChannel === ch}
                className={bChannel === ch ? "btn-primary btn-sm" : "btn-ghost btn-sm"}
              >
                {ch} Walk-In
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="rec-doc">Doctor</label>
              <select
                id="rec-doc"
                className="input"
                value={bDoctor}
                onChange={(e) => { setBDoctor(e.target.value); setBTime(""); }}
              >
                {data.doctors.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.specialization}) — {money(d.fee)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="rec-date">Date</label>
              <input
                id="rec-date"
                type="date"
                min={todayISO()}
                className="input"
                value={bDate}
                onChange={(e) => { setBDate(e.target.value); setBTime(""); }}
              />
            </div>
          </div>
          <div>
            <label className="label">Free Time Slots (double booking blocked)</label>
            {availSlots.length === 0 ? (
              <p className="text-xs text-muted">No schedule available for this doctor on the selected date.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {availSlots.map((s) => (
                  <button
                    key={s.time}
                    type="button"
                    disabled={s.state !== "free"}
                    onClick={() => setBTime(s.time)}
                    className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                      s.state !== "free"
                        ? "cursor-not-allowed border-line/30 bg-muted/10 text-muted line-through opacity-50"
                        : bTime === s.time
                          ? "border-primary bg-primary text-primary-fg shadow-glow"
                          : "border-line/60 hover:border-primary hover:text-primary"
                    }`}
                  >
                    {fmtTime(s.time)}
                    {s.state !== "free" && <span className="block text-[9px] font-normal no-underline">{s.state === "past" ? "Passed" : "Booked"}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="rec-name">Patient Name *</label>
              <input id="rec-name" className="input" value={bName} onChange={(e) => setBName(e.target.value)} placeholder="Full name" required />
            </div>
            <div>
              <label className="label" htmlFor="rec-phone">Phone *</label>
              <input id="rec-phone" type="tel" className="input" value={bPhone} onChange={(e) => setBPhone(e.target.value)} placeholder="03001234567" required />
            </div>
            <div>
              <label className="label" htmlFor="rec-email">Email (optional)</label>
              <input id="rec-email" type="email" className="input" value={bEmail} onChange={(e) => setBEmail(e.target.value)} placeholder="patient@example.com" />
            </div>
          </div>
          {bPhone.replace(/\D/g, "").length >= 10 && (
            <div className={`rounded-xl border px-3 py-2 text-xs ${matchedPatient ? "border-ok/40 bg-ok/10 text-ok" : "border-primary/30 bg-primary/5 text-primary"}`}>
              {matchedPatient ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>Existing record found: <strong>{matchedPatient.name}</strong> (ID: <code>{matchedPatient.id}</code>)</span>
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => {
                      setBName(matchedPatient.name);
                      if (!bEmail && matchedPatient.email) setBEmail(matchedPatient.email);
                    }}
                  >
                    Use existing details
                  </button>
                </div>
              ) : (
                <span>New patient — a unique Patient ID will be created automatically.</span>
              )}
            </div>
          )}
          <div>
            <label className="label" htmlFor="rec-reason">Reason for visit</label>
            <input id="rec-reason" className="input" value={bReason} onChange={(e) => setBReason(e.target.value)} placeholder="e.g. Routine checkup, fever, follow-up" />
          </div>
          {bErr && <p className="err" role="alert">{bErr}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setBookingOpen(false)} disabled={bBusy}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={bBusy || !bTime}>
              {bBusy ? "Booking..." : `Confirm ${bChannel} Booking`}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

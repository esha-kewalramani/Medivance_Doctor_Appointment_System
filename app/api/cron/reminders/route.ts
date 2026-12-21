import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendEmailWithResend } from "@/lib/email/resend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function minutesUntilSlot(dateStr: string, timeStr: string, now: Date): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = (timeStr || "00:00").slice(0, 5).split(":").map(Number);
  const slot = new Date(y, m - 1, d, hh, mm, 0, 0);
  return Math.round((slot.getTime() - now.getTime()) / 60000);
}

/**
 * Automated Reminder Cron Endpoint (Step 4: REMINDER)
 * Runs on schedule (e.g. Vercel Cron every 30 min) to send real 24h & 30m
 * appointment reminder emails via Resend even when no browser is open.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ ok: false, error: "Unauthorized cron request." }, { status: 401 });
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      {
        ok: true,
        skipped: true,
        message: "Supabase env vars not configured. Reminder cron standing by.",
      },
      { status: 200 }
    );
  }

  try {
    const sb = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    const now = new Date();
    const today = toISODate(now);
    const tomorrow = toISODate(new Date(now.getTime() + 24 * 60 * 60 * 1000));

    const { data: appts, error } = await sb
      .from("appointments")
      .select("id, ref, patient_id, doctor_id, date, time, status")
      .in("status", ["approved", "pending"])
      .in("date", [today, tomorrow]);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    if (!appts?.length) {
      return NextResponse.json({ ok: true, checked: 0, sent24h: 0, sent30m: 0, errors: 0 });
    }

    const patientIds = Array.from(new Set(appts.map((a) => a.patient_id).filter(Boolean)));
    const doctorIds = Array.from(new Set(appts.map((a) => a.doctor_id).filter(Boolean)));

    const [{ data: patients }, { data: doctors }] = await Promise.all([
      sb.from("patients").select("id, name, email").in("id", patientIds),
      sb.from("doctors").select("id, name, specialization").in("id", doctorIds),
    ]);

    const patMap = new Map((patients ?? []).map((p) => [p.id, p]));
    const docMap = new Map((doctors ?? []).map((d) => [d.id, d]));

    let sent24h = 0;
    let sent30m = 0;
    let skipped = 0;
    let errors = 0;

    for (const ap of appts) {
      const pat = patMap.get(ap.patient_id);
      const doc = docMap.get(ap.doctor_id);
      if (!pat?.email || /@guest\.medivance\.pk$/i.test(pat.email) || /^voice\./i.test(pat.email) || /^walkin\./i.test(pat.email)) {
        skipped++;
        continue;
      }

      const mins = minutesUntilSlot(ap.date, ap.time, now);
      let kind: "REMINDER_24H" | "REMINDER_30M" | null = null;
      if (mins > 0 && mins <= 60) kind = "REMINDER_30M";
      else if (mins >= 23 * 60 && mins <= 25 * 60) kind = "REMINDER_24H";

      if (!kind) {
        skipped++;
        continue;
      }

      const subject =
        kind === "REMINDER_30M"
          ? `Reminder: Your appointment starts soon (${ap.ref}) — MEDIVANCE`
          : `Reminder: Appointment tomorrow (${ap.ref}) — MEDIVANCE`;

      const res = await sendEmailWithResend({
        to: pat.email,
        subject,
        patientName: pat.name || "Patient",
        doctorName: doc ? `${doc.name} (${doc.specialization})` : "Your MEDIVANCE Doctor",
        appointmentDate: ap.date,
        appointmentTime: ap.time,
        type: kind,
      });

      if (res.ok) {
        if (kind === "REMINDER_30M") sent30m++;
        else sent24h++;
      } else {
        errors++;
      }
    }

    return NextResponse.json({
      ok: true,
      checked: appts.length,
      sent24h,
      sent30m,
      skipped,
      errors,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Reminder cron failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

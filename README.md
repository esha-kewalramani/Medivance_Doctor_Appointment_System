<div align="center">

# MEDIVANCE

### Smart Healthcare & AI-Powered Doctor Appointment System

*A full-stack, role-based clinic platform featuring **12-step hospital automation**, **multilingual Voice AI (English / Urdu / Sindhi)**, **live OPD queues**, **Lab & Pharmacy inventory**, **Resend email + 1-click WhatsApp confirmations**, and **Supabase + LocalStorage dual mode**.*

![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20Postgres-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Resend](https://img.shields.io/badge/Resend-Email%20Engine-000000?style=for-the-badge&logo=resend&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

![Doctors](https://img.shields.io/badge/Doctors-20%20Specialists-0ea5e9?style=flat-square)
![Departments](https://img.shields.io/badge/Departments-15-0f766e?style=flat-square)
![Fees](https://img.shields.io/badge/Consultation%20Fees-Rs%20250%20%E2%80%93%20Rs%202%2C000-16a34a?style=flat-square)
![Gallery](https://img.shields.io/badge/Hospital%20Spaces-18%20Verified%20Photos-6366f1?style=flat-square)

[Highlights](#-highlights) · [12-Step Automation](#-12-step-clinic-automation) · [Voice AI](#-multilingual-voice-ai) · [Routes](#-application-routes) · [Setup](#-local-setup) · [Deployment](#-deployment-vercel)

</div>

---

## Highlights

- **20 Doctors Across 15 Distinct Departments** — complete profiles with portraits (`public/doctors/d1.jpg`–`d20.jpg`), qualifications, languages, schedules, reviews, and affordable fees (**Rs 250 – Rs 2,000**).
- **Unified Doctors Search** — compact 3-line bar combining **AI Symptom Match**, live keyword/specialty search, experience & availability filters, `Top rated 4.5+`, `Saved`, and sorting over an even **4-column grid**.
- **18-Space Inside Hospital Gallery (`/inside`)** — curated, department-matched photography with click-to-enlarge modal (`01` Exterior → `18` Cardiac Care & Echo Suite), with a clean single-row preview on the Home page.
- **Accessible Multilingual Voice AI** — **English (`en-US`)**, **Urdu (`ur-PK`)**, and **Sindhi (`sd-PK` with automatic Urdu audio fallback)**, RTL prompt layout, Replay Audio button, and **guest booking with or without login**.
- **Dual Operating Mode** — runs immediately in **Demo Mode (LocalStorage)** with zero setup, or connects automatically to **Supabase Auth + Postgres + Row Level Security** when environment keys are configured.
- **Dark & Light Themes** — CSS variable theming with animated toggle across all public pages and portals.
- **Real Notifications** — **Resend** email engine, keyless 1-click **WhatsApp** links (`api.whatsapp.com/send`), and a **Vercel Cron** endpoint (`/api/cron/reminders`) running every 30 minutes.

---

## 12-Step Clinic Automation

| # | Stage | Implementation |
| :-: | :--- | :--- |
| **1** | **Booking** | Online guest (`/book`), signed-in patient (`/patient/book`), Voice AI (guest or logged-in), and **Reception / Phone Walk-In** modal in Admin Appointments — all share live free slots and block double booking. |
| **2** | **Registration** | Auto-generates unique Patient IDs and performs **smart lookup by email or normalized phone (last 10 digits)** to reuse existing patient records instead of creating duplicates. |
| **3** | **Confirmation** | Branded **Resend** confirmation email + keyless 1-click **WhatsApp** confirmation (`api.whatsapp.com/send`) with doctor, date, time, and reference across Patient, Guest, Voice AI, and Admin flows. |
| **4** | **Reminder** | In-app `AutomatedRemindersCard`, Google Calendar / `.ics` downloads, and automated server-side cron (`/api/cron/reminders` + `vercel.json`) firing **24h** and **30m** reminder emails via Resend. |
| **5** | **Check-In & Token** | Patient self check-in (`HospitalArrivalCheckIn` + QR pass) **and** 1-click **Reception Check-In & Sequential Token** issuing inside Admin Appointments, synced live via `BroadcastChannel`. |
| **6** | **Doctor Alert** | Automatic **Patient Snapshot & Vitals** strip inside the active consultation card (`DoctorQueueController`) showing blood group, past visits, prescriptions, allergy alerts, and latest vitals. |
| **7** | **Consultation** | `DoctorPrescriptionModal` with diagnosis, formulary presets, **live allergy & drug-family cross-reactivity warnings** (Penicillin, NSAID, Sulfa, Cephalosporin, Paracetamol), and clinical override acknowledgement. Prescriptions persist reliably across Supabase syncs. |
| **8** | **Lab & Pharmacy** | Shared `lib/clinicOps.ts` store + `LabPharmacyPanel` on `/admin`. Issuing a prescription **auto-creates Pharmacy orders** and optional **Lab orders** (`CBC`, `Blood Sugar`, `Lipid Profile`, `X-Ray`, `ECG`, `Urine DR`); dispensing decrements stock with **low-stock alerts**. |
| **9** | **Billing** | `ReceiptModal` automatically itemizes **Consultation Fee + Lab Tests + Pharmacy Medicines**, calculates **Grand Total**, **Paid Online**, and **Balance Due at Clinic**, and prints cleanly to PDF. |
| **10** | **Report Update** | Patients upload PDF/image reports directly inside **Consultation Records** on `/patient`, attaching to their record and **automatically notifying the attending doctor** to review. |
| **11** | **Follow-Up** | Optional **+7 / +14 / +30 days** (or custom date) follow-up scheduler inside `DoctorPrescriptionModal` — prints on the prescription, notifies the patient, and sends a Resend follow-up reminder email. |
| **12** | **Daily Closing** | **Daily Closing Summary** card on `/admin/reports` totalling today's patients, collected income, pending dues, and lab/pharmacy revenue — with 1-click **Daily CSV** and **Full JSON Backup** exports. |

---

## Multilingual Voice AI

- Floating icon-only **Voice AI** button stacked cleanly above **Emergency** (bottom-right on desktop & mobile).
- Languages: **English (`en-US`)** · **اردو (`ur-PK`)** · **سنڌي (`sd-PK`)** with automatic fallback to Urdu audio if a device lacks a Sindhi OS voice.
- Built for accessibility & non-literate users: auto-spoken step instructions, **Replay** button, RTL display for Urdu/Sindhi, multilingual spoken commands/ordinals (`1/2/3`, `pehla/doosra/teesra`, `پهريون/ٻيو/ٽيون`), and voice-guided guest booking with no login required.
- Optional AI backend (`/api/ai/assistant`): supports **Gemini (`GEMINI_API_KEY`)** or **OpenAI (`OPENAI_API_KEY`)** with automatic graceful fallback to local rule-based replies.

---

## Departments & Doctors (20 Specialists · 15 Departments)

| Department | Specialists | Fee Range |
| :--- | :--- | :--- |
| Cardiology | Dr. Ayesha Khan, Dr. Faisal Mehmood | Rs 1,300 – Rs 1,800 |
| Dermatology | Dr. Sara Ahmed, Dr. Sana Iqbal | Rs 1,000 – Rs 1,200 |
| Neurology | Dr. Zainab Tariq, Dr. Salman Qureshi | Rs 1,800 – Rs 2,000 |
| Ophthalmology | Dr. Hina Aslam, Dr. Nadia Kamal | Rs 1,400 – Rs 1,500 |
| Pediatrics | Dr. Maria Fatima, Dr. Owais Rehman | Rs 400 – Rs 700 |
| General Medicine | Dr. Hassan Raza | Rs 600 |
| Orthopedics | Dr. Kamran Siddiqui | Rs 2,000 |
| Dentistry | Dr. Zeeshan Ali | Rs 900 |
| Gynecology | Dr. Rabia Shah | Rs 1,500 |
| Endocrinology & Diabetes | Dr. Nadir Hussain | Rs 250 |
| Pulmonology | Dr. Adnan Javed | Rs 500 |
| Pain & Spine Medicine | Dr. Bilal Siddiqui | Rs 1,600 |
| Cornea & LASIK Surgery | Dr. Tariq Mehmood | Rs 1,750 |
| Psychiatry | Dr. Mehwish Siddiqui | Rs 1,200 |
| ENT | Dr. Amna Qadri | Rs 850 |

---

## Application Routes

### Public
| Route | Description |
| :--- | :--- |
| `/` | Hospital hero, single-row gallery preview, departments, facilities, patient journey, stats, featured doctors, testimonials, contact |
| `/inside` | Full 18-space department-matched hospital photo gallery with lightbox |
| `/doctors` · `/doctors/[id]` | Unified 3-line search/AI Match bar + 4-column doctor directory & rich profiles |
| `/book` | Direct guest booking (no login required, auto-approved, itemized receipt + WhatsApp confirmation) |
| `/location` | Live Hospital & Emergency Location dashboard |
| `/workspace` · `/login` · `/login/[role]` | Role portal entry & authentication |
| `/register` · `/register/doctor` | Patient & doctor self-registration |
| `/reset-password` · `/email-confirmed` | Account recovery & verification |
| `/verify/rx` | Digital prescription QR verification |
| `/about` · `/contact` | About & contact pages |

### Role Portals
- **Patient (`/patient`):** Dashboard, Consultation Records & Report Upload, Prescriptions & QR Viewer, Live Queue & Check-In, `/patient/book`, `/patient/appointments`, `/patient/doctors`, `/patient/assistant`, `/patient/video`, `/patient/profile`
- **Doctor (`/doctor`):** Dashboard with Live Queue Controller & Patient Snapshot/Vitals, `/doctor/appointments` (write Rx with Allergy Warnings, Lab Orders & Follow-Up), `/doctor/availability`, `/doctor/patients`, `/doctor/profile`
- **Admin (`/admin`):** Overview + **Lab & Pharmacy Desk**, `/admin/appointments` (Phone/Reception booking, smart patient ID lookup, 1-click check-in & token, WhatsApp confirmation), `/admin/doctors`, `/admin/patients`, `/admin/specializations`, `/admin/reports` (**Daily Closing & JSON/CSV Backup**), `/admin/settings`

### API Routes
| Endpoint | Purpose |
| :--- | :--- |
| `POST /api/ai/assistant` | Multilingual Voice & Care Assistant (Gemini / OpenAI / local fallback) |
| `GET /api/cron/reminders` | Scheduled 24h & 30m Resend reminder email job (Vercel Cron every 30 min) |
| `POST /api/notify/email` | Resend email delivery engine |
| `POST /api/notify/whatsapp` | Keyless WhatsApp direct-link formatter |
| `POST /api/notify/dispatch` | Unified notification dispatcher |
| `POST /api/notify/sms` | Deprecated (`410 Gone` — SMS replaced by Email + WhatsApp) |

---

## Architecture & User Journey

### User Journey

```mermaid
flowchart LR
    A[Splash Screen] --> B[Home]
    B --> C[Inside Gallery / Doctors]
    B --> D[Live Location]
    B --> E[Guest Booking /book]
    B --> F[Voice AI EN/UR/SD]
    B --> G[Workspace / Login]
    G --> H[Patient Portal]
    G --> I[Doctor Portal]
    G --> J[Admin + Reception Portal]
```

### System Architecture

```mermaid
flowchart TB
    UI["Next.js 14 App Router (React + TypeScript + Tailwind)"] --> MODE{"Supabase keys configured?"}
    MODE -- No --> LS[("Browser LocalStorage + BroadcastChannel")]
    MODE -- Yes --> AUTH["Supabase Auth"]
    MODE -- Yes --> DB[("Supabase Postgres + Row Level Security")]
    UI --> API["Next.js API Routes"]
    API --> EMAIL["Resend Email Engine"]
    API --> WA["1-Click WhatsApp Links"]
    API --> AI["Voice & Care AI (Gemini / OpenAI / Fallback)"]
    CRON["Vercel Cron (every 30m)"] --> API
```

---

## Tech Stack

- **Framework:** Next.js 14 (App Router), React 18, TypeScript 5.6
- **Styling:** Tailwind CSS, CSS variable dark/light theming, Lucide Icons
- **Data & Auth:** Supabase (Postgres, Auth, Row Level Security) + LocalStorage Demo Mode + `BroadcastChannel` cross-tab sync
- **Visualization & Alerts:** Recharts, SweetAlert2
- **Messaging & Automation:** Resend Email API, Direct WhatsApp Links (`api.whatsapp.com/send`), Vercel Cron
- **Deployment:** Vercel

---

## Local Setup

```bash
npm install
npm run dev        # http://localhost:3000
```

Without `.env.local`, the app starts immediately in **Demo Mode (LocalStorage)** with all 20 doctors, 15 departments, 18 hospital gallery spaces, and all 12 automation steps working out of the box.

### Scripts
| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm start` | Serve production build |
| `npm run lint` | Run ESLint |
| `npm run seed:supabase` | Seed Supabase database & demo logins |

---

## Environment Variables

Create `.env.local` in the project root (never commit it):

```env
# Supabase (optional — enables live DB & Auth)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY   # local seeding & cron only

# Resend Email Delivery (optional — simulates cleanly if unset)
RESEND_API_KEY=re_your_resend_api_key
RESEND_FROM_EMAIL=MEDIVANCE Healthcare <onboarding@resend.dev>

# Cron Protection (optional)
CRON_SECRET=your_random_cron_secret

# AI Assistant (optional — falls back to local rules if unset)
GEMINI_API_KEY=your_gemini_key
# or OPENAI_API_KEY=your_openai_key
```

---

## Demo Login Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Patient** | `patient@medivance.pk` | `P*********3` |
| **Doctor** | `doctor@medivance.pk` | `D********3` |
| **Admin** | `admin@medivance.pk` | `A*******3` |

> [!WARNING]
> Demo Mode stores credentials locally in the browser for academic/testing presentation only. Use **Supabase Mode** with real credentials for production security.

---

## Deployment (Vercel)

1. Push the repository to GitHub.
2. Import the project in **Vercel**.
3. Add environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and optional `CRON_SECRET` / `GEMINI_API_KEY`).
4. Deploy — `vercel.json` automatically enables the `/api/cron/reminders` schedule every 30 minutes.

---

## Credits

**Team:** Esha Kewalramani (Lead), Ayesha, Kiran Bibi  
**Tagline:** *Where Care Meets Tomorrow.*

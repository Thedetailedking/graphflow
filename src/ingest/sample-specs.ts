export interface SampleSpec {
  id: string;
  title: string;
  badge: string;
  summary: string;
  specText: string;
}

export const SAMPLE_SPECS: readonly SampleSpec[] = [
  {
    id: "hospital-management",
    title: "Hospital Management App",
    badge: "Full-Stack Web",
    summary:
      "Patient intake, appointment scheduling, doctor notes, and billing dashboard for a mid-sized clinic.",
    specText: `# CareFlow — Hospital & Clinic Management App

## Overview
We want to build a web application for a mid-sized outpatient clinic to replace spreadsheets and paper intake forms.

## Users
1. **Receptionists:** Register new patients, book/reschedule appointments, and check patients in.
2. **Doctors & Nurses:** View today's queue, read patient history, record visit notes and prescriptions.
3. **Clinic Admins:** Manage staff accounts, room schedules, and basic billing summaries.

## Core Workflows
- Patient registration with contact info, allergies, and insurance notes.
- Appointment booking with conflict detection per doctor and time slot.
- Visit charting: doctor records diagnosis, notes, and follow-up date; status moves to completed.
- Simple invoice generation per visit with paid/unpaid status tracking.

## Non-Goals (v1)
- No direct insurance EDI clearinghouse integrations.
- No native mobile app yet (responsive web only).`,
  },
  {
    id: "church-community-insforge",
    title: "Church Community Hub (InsForge)",
    badge: "Web • InsForge",
    summary:
      "Member directory, small-group signups, event RSVPs, and volunteer rotas built on Next.js + InsForge.",
    specText: `# GraceConnect — Church Community & Volunteer Hub

## Overview
A welcoming web portal for a local church to manage member directories, small-group signups, Sunday volunteer schedules, and event RSVPs.

## Preferred Tech Stack
- Frontend: Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui
- Backend & Auth: InsForge (PostgreSQL + RLS + InsForge Auth)

## Target Users
- **Church Members:** Browse upcoming events, RSVP, join small groups, and view their volunteer shifts.
- **Ministry Leaders:** Post events, manage small-group rosters, and confirm volunteer coverage.
- **Pastors / Admins:** Approve new member profiles and manage ministry roles.

## Key Requirements
- Role-based access control enforced on the server (members can only edit their own profiles).
- Clean, calm, mobile-friendly UI that non-technical members can use easily on their phones.`,
  },
  {
    id: "invoice-automation-api",
    title: "Invoice & Webhook Automation API",
    badge: "Headless API • Python",
    summary:
      "Backend-only Python FastAPI service that ingests order webhooks, generates PDF invoices, and retries delivery.",
    specText: `# LedgerPulse — Headless Invoice & Webhook API

## Overview
A backend-only Python FastAPI service (no frontend UI) that receives signed e-commerce order webhooks, generates structured invoice records in PostgreSQL, and dispatches webhook notifications to accounting tools.

## Technical Requirements
- Language & Framework: Python 3.12 + FastAPI + Pydantic v2
- Database: PostgreSQL with Alembic migrations
- Security: HMAC signature verification on incoming webhooks, API key authentication for merchant endpoints, idempotency keys to prevent duplicate invoices.
- Reliability: Automatic retry queue with exponential backoff for failed outbound accounting webhooks.

## Non-Goals (v1)
- No web dashboard or UI (API + OpenAPI docs only).`,
  },
];

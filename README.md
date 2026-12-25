# GREEN IELTS

Commercial Computer-Delivered IELTS Practice & Mock Test SaaS Platform built with **Next.js App Router (TypeScript strict)**, **Tailwind CSS v4 (3-Theme: Light / Dark / Eye Care)**, **Supabase (PostgreSQL + Auth + RLS + Realtime + Storage)**, **100% Free-Tier AI Router (Gemini / OpenRouter / Groq)**, **GitHub Content Sync**, and **SePay VietQR** — optimized for deployment on **Vercel**.

## Features
- **3-Theme WCAG 2.2 AA/AAA Design System:** Luxury White (`light`), Obsidian Dark (`dark`), and Warm Ivory (`eye-care`) + Bilingual **Vietnamese / English** UI.
- **3 Commercial Plans:** Single Skill (`199.000 ₫/tháng`), Individual (`599.000 ₫/tháng`, 16W/12S), Classroom B2B (`300.000 ₫/tháng/học sinh`, min 20 seats, 8W/4S) + GREEN IELTS Wallet.
- **Computer-Delivered Exam Engine:** Split-screen Reading with token-indexed highlights & notes, all 12 official IELTS question types (`@dnd-kit`), Listening with Audio Preflight & 2-min review, Writing editor with IELTS word counter, and **3-Strike Fullscreen Anti-Cheat Proctoring**.
- **Real-Time Lip-Synced Speaking Room:** Zero-cost browser lip-synced Examiner Avatar, compressed Opus recording, Part 2 Cue Card & Scratchpad, and 4-criteria AI grading.
- **SePay Automated VietQR & Supabase Realtime:** Instant order confirmation without polling.
- **Super-Admin Portal (`/admin`) & B2B Classroom Workspace (`/classroom`).**

## Quick Start
```bash
npm install
cp .env.example .env.local
npm run dev
```

## Deployment (GitHub → Vercel)
1. Run `supabase/migrations/001_schema.sql`, `002_rls_policies.sql`, and `003_atomic_rpcs.sql` in Supabase SQL Editor.
2. Import this GitHub repository in Vercel and configure environment variables from `.env.example`.
3. Configure GitHub Webhook (`/api/webhooks/github`) and SePay Webhook (`/api/webhooks/sepay`).

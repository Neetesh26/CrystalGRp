# Crystal People (Lite)

Monthly performance check-in tool built for **Crystal Group** (20-person team) with **React + Vite**, **Supabase**, and **Free AI Coaching** (Google Gemini Flash or Groq Llama 3.3 70B).

---

## Key Features

- **Role-Based Demo Login**
  - **Manager (`Elena Vance`)**: Score all 20 employees monthly (`1–5`) across **Output Quality**, **Attendance**, and **Teamwork**, write feedback, and inspect team completion metrics.
  - **Employee (`20 team members`)**: Searchable directory to sign in as any team member and view their personal monthly score history, dimension breakdowns, trend sparkline, and manager comments in a chronological timeline.
- **Supabase Persistence**
  - One row per monthly review (`(employee_id, review_month)` unique constraint) storing dimension scores, computed `overall_score`, written `comment`, employee/manager metadata, and timestamps.
  - Includes an automatic **Local Demo Fallback** (`localStorage`) when Supabase env vars are not yet configured, plus an in-app **Connections** modal for rapid testing.
- **Genuine Value AI Integration (Zero Fluff)**
  1. **Manager Review Coach (`analyzeManagerDraft`)**: Checks score-to-comment alignment (catches contradictions like a 2/5 Attendance rating with no attendance explanation), scores actionability (1–10), proposes a constructive rewrite grounded strictly in the manager's notes, and generates targeted 1:1 prompts from prior months.
  2. **Team Pulse Brief (`generateTeamBrief`)**: Synthesizes the month's submitted reviews into bright spots, follow-up patterns, and a next-month focus.
  3. **Employee Growth Plan Synthesizer (`generateEmployeeGrowthPlan`)**: Turns an employee's historical timeline into consistent strengths, a primary focus area, and 3 concrete next-month actions.

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Set Up Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor -> New Query** and run [`supabase/schema.sql`](./supabase/schema.sql).
   - This creates `public.reviews`, sets up indexes & prototype RLS policies, and seeds 22 realistic multi-month check-ins.
3. Copy your **Project URL** and **Anon Public Key** from **Project Settings -> API**.

### 3. Get a Free AI API Key (Pick Either)
- **Google Gemini Free Tier**: [aistudio.google.com/apikey](https://aistudio.google.com/apikey) (`gemini-2.5-flash` / `gemini-2.0-flash`)
- **Groq Free Tier**: [console.groq.com/keys](https://console.groq.com/keys) (`llama-3.3-70b-versatile`)

### 4. Configure Environment Variables
```bash
cp .env.example .env
```
Fill in `.env`:
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_GEMINI_API_KEY=your-gemini-key
# Optional alternative:
# VITE_GROQ_API_KEY=your-groq-key
VITE_AI_PROVIDER=gemini
```
*(You can also configure these directly inside the running app via the **Connections / Configure APIs** button in the top bar.)*

### 5. Run Locally
```bash
npm run dev
```

### 6. Build & Deploy (Vercel / Netlify)
```bash
npm run build
```
- **Vercel**: Import the GitHub repo, add the `VITE_*` env vars in Vercel Project Settings, and deploy (`vercel.json` is already included).


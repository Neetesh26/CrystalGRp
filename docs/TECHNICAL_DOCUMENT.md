# Crystal People (Lite) — One-Page Technical Document

## 1. System Overview & Stack
Crystal People (Lite) is a lightweight internal performance check-in web app designed for a 20-person team at Crystal Group.

- **Frontend:** React 19 + Vite + Tailwind CSS v4 + Lucide Icons
- **Database:** Supabase (PostgreSQL via `@supabase/supabase-js`)
- **AI Layer:** Direct client integration with free-tier LLM APIs — **Google Gemini Flash** (`gemini-2.5-flash` / `gemini-2.0-flash`) and **Groq** (`llama-3.3-70b-versatile`), enforcing structured JSON output.
- **Hosting:** Static SPA build (`dist/`), ready for Vercel (`vercel.json` included) or Netlify.

---

## 2. Database Schema (`public.reviews`)
Per the requirement of **one row per monthly review**, all check-in records live in `public.reviews` (`supabase/schema.sql`):

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` (PK) | Auto-generated via `gen_random_uuid()` |
| `employee_id` | `text` | e.g., `emp-01` (`unique` with `review_month`) |
| `employee_name` / `employee_role` / `department` | `text` | Denormalized snapshot for fast reads |
| `review_month` | `text` | `YYYY-MM` format validated by regex check |
| `output_quality`, `attendance`, `teamwork` | `smallint` | Constrained `BETWEEN 1 AND 5` |
| `overall_score` | `numeric(3,2)` | Postgres `GENERATED ALWAYS AS` stored average |
| `comment` | `text` | Manager's written monthly feedback |
| `manager_id`, `manager_name` | `text` | Reviewer attribution |
| `ai_insights` | `jsonb` | Optional snapshot of AI coach output |
| `created_at`, `updated_at` | `timestamptz` | Auto-managed timestamps (`set_updated_at()` trigger) |

- **Upsert Semantics:** `(employee_id, review_month)` uniqueness enables idempotent `upsert` so managers can revise a check-in within the cycle without duplicate rows.
- **Prototype Access vs. Production Auth:** Hardcoded demo users satisfy the zero-auth prototype scope, paired with open prototype RLS policies. In production, login would move to Supabase Auth with JWT `role` claims and strict RLS restricting employees to `employee_id = auth.uid()`.

---

## 3. Application Architecture
- **`src/data/team.js`**: Defines the manager (`Elena Vance`), 20 Crystal Group employees across 7 departments, scoring dimensions, and 22 realistic historical seed reviews.
- **`src/lib/supabaseClient.js`**: Wraps Supabase reads/upserts with a runtime config resolver (`.env` or browser-saved overrides in the Connections modal) and a transparent `localStorage` fallback if Supabase credentials are absent.
- **`src/lib/aiCoach.js`**: Encapsulates structured-JSON prompts for three workflows:
  1. `analyzeManagerDraft` — score/comment alignment check, actionability rating, grounded rewrite, and 1:1 prompts using prior review history.
  2. `generateTeamBrief` — executive monthly pulse across all reviewed team members.
  3. `generateEmployeeGrowthPlan` — multi-month personal growth synthesis for employees.
- **`src/components/ManagerDashboard.jsx`**: Split-pane team roster (filterable by pending/reviewed status), 1–5 dimension selectors, trend sparkline, prior-month context, and inline AI Review Coach.
- **`src/components/EmployeeDashboard.jsx`**: Personal KPIs, dimension averages, SVG score sparkline, chronological timeline, and on-demand AI Growth Synthesizer.


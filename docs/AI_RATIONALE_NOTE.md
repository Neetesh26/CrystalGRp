# Short Note: AI Design Rationale & Future Improvements

## Why I Used AI This Way
In performance review tools, AI is often bolted on as a "generate a review from 2 bullet points" button—which actively harms trust because employees quickly recognize hollow, fabricated praise.

Instead, I targeted the two real friction points in monthly check-ins for a 20-person team:

1. **Preventing Low-Signal & Misaligned Manager Feedback (Manager Review Coach):**  
   When a manager scores 20 people every month, fatigue leads to vague comments (*"Good month"*) or accidental mismatches (e.g., giving a `2/5` in Attendance while writing only about code quality). The **AI Review Coach** audits the manager's *own* draft against the numeric 1–5 scores and the employee's prior months: flagging score–comment contradictions, rating actionability, suggesting a sharper rewrite grounded strictly in what the manager observed, and proposing targeted 1:1 questions.
2. **Turning Static History into Next Steps (Employee Growth Synthesizer & Team Pulse Brief):**  
   For employees, reading 3–6 past monthly cards doesn't automatically answer *"What should I change this month?"* The **AI Growth Synthesizer** distills longitudinal feedback into consistent strengths, one primary focus area, and three concrete actions. Likewise, the **Team Pulse Brief** surfaces cross-team patterns (e.g., department-wide attendance dips) without manual spreadsheet aggregation.

## What I Would Improve With More Time
1. **Serverless AI Proxy (Supabase Edge Functions):** Currently, the free Gemini/Groq API key is used client-side for zero-backend simplicity in a static SPA. In production, I would move all LLM calls into a **Supabase Edge Function** so API keys never touch the browser and rate limits/audit logs are enforced server-side.
2. **Real Auth & Scoped RLS:** Replace the hardcoded role switcher with **Supabase Auth** (Google Workspace SSO / Magic Link) and enforce PostgreSQL Row-Level Security so employees can only query their own rows and managers can only score their direct reports.
3. **Structured Prompt Guardrails & Caching:** Cache generated Team Pulse Briefs and Employee Growth Plans in Supabase (invalidated only when a new review row is inserted/updated) to eliminate redundant LLM calls and improve latency.
4. **Action-Item Carryover & Calibration View:** Track whether last month's 1:1 action items were completed in the next check-in, and add a manager calibration histogram to detect scoring drift or leniency bias across departments.


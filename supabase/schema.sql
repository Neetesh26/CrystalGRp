-- Crystal People (Lite) — Supabase Database Schema & Seed Data
-- Run this entire script in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)

-- 1. Create the monthly reviews table (one row per employee per month)
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  employee_id text not null,
  employee_name text not null,
  employee_role text not null,
  department text not null,
  review_month text not null check (review_month ~ '^\d{4}-\d{2}$'),
  output_quality smallint not null check (output_quality between 1 and 5),
  attendance smallint not null check (attendance between 1 and 5),
  teamwork smallint not null check (teamwork between 1 and 5),
  overall_score numeric(3, 2) generated always as (
    round((output_quality + attendance + teamwork)::numeric / 3.0, 2)
  ) stored,
  comment text not null,
  manager_id text not null default 'mgr-01',
  manager_name text not null default 'Elena Vance',
  ai_insights jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reviews_employee_month_unique unique (employee_id, review_month)
);

-- 2. Helpful indexes for manager & employee queries
create index if not exists idx_reviews_employee_month
  on public.reviews (employee_id, review_month desc);

create index if not exists idx_reviews_month
  on public.reviews (review_month desc);

-- 3. Auto-update updated_at timestamp on edits
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_reviews_updated_at on public.reviews;
create trigger trg_reviews_updated_at
  before update on public.reviews
  for each row
  execute function public.set_updated_at();

-- 4. Row-Level Security & Table Grants (Prototype policy for hardcoded login without Supabase Auth)
-- NOTE: In production, replace with Supabase Auth JWT policies scoped by auth.uid() / role.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.reviews to anon, authenticated;

alter table public.reviews enable row level security;

drop policy if exists "Allow prototype anon read" on public.reviews;
create policy "Allow prototype anon read"
  on public.reviews for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow prototype anon insert" on public.reviews;
create policy "Allow prototype anon insert"
  on public.reviews for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow prototype anon update" on public.reviews;
create policy "Allow prototype anon update"
  on public.reviews for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow prototype anon delete" on public.reviews;
create policy "Allow prototype anon delete"
  on public.reviews for delete
  to anon, authenticated
  using (true);

-- 5. Seed realistic multi-month check-in history across Crystal Group's 20-person team
-- Safe to re-run (uses ON CONFLICT DO NOTHING)
insert into public.reviews (
  employee_id, employee_name, employee_role, department, review_month,
  output_quality, attendance, teamwork, comment, manager_id, manager_name, created_at
) values
  -- Aarav Mehta (emp-01) - Steady upward growth
  ('emp-01', 'Aarav Mehta', 'Frontend Engineer', 'Engineering', '2026-09', 4, 4, 4,
   'Shipped the new billing settings view cleanly with zero regressions. Could speak up more during sprint planning.',
   'mgr-01', 'Elena Vance', '2026-09-29T16:30:00Z'),
  ('emp-01', 'Aarav Mehta', 'Frontend Engineer', 'Engineering', '2026-10', 4, 5, 4,
   'Very reliable attendance and crisp component refactors. Helped unblock two QA tickets ahead of release.',
   'mgr-01', 'Elena Vance', '2026-10-30T15:15:00Z'),
  ('emp-01', 'Aarav Mehta', 'Frontend Engineer', 'Engineering', '2026-11', 5, 5, 5,
   'Led the accessibility audit across all core forms and paired proactively with junior designers. Benchmark month.',
   'mgr-01', 'Elena Vance', '2026-11-28T17:10:00Z'),

  -- Priya Nair (emp-02) - Strong output, slight attendance dip in Oct, recovered in Nov
  ('emp-02', 'Priya Nair', 'Backend Engineer', 'Engineering', '2026-09', 5, 4, 4,
   'API latency dropped 32% after her query tuning. Documentation on the migration script was thorough.',
   'mgr-01', 'Elena Vance', '2026-09-29T16:40:00Z'),
  ('emp-02', 'Priya Nair', 'Backend Engineer', 'Engineering', '2026-10', 5, 3, 4,
   'Technical delivery stayed top-tier, though missed two morning standups without advance notice. Let us align on core hours.',
   'mgr-01', 'Elena Vance', '2026-10-30T15:25:00Z'),
  ('emp-02', 'Priya Nair', 'Backend Engineer', 'Engineering', '2026-11', 5, 5, 5,
   'Consistent standup presence and mentored Marcus on Postgres indexing. Zero production incidents.',
   'mgr-01', 'Elena Vance', '2026-11-28T17:20:00Z'),

  -- Lucas Fernandez (emp-03) - Needs teamwork coaching
  ('emp-03', 'Lucas Fernandez', 'Product Designer', 'Design', '2026-09', 4, 4, 3,
   'High-craft Figma prototypes, but handoff specs lacked edge-case states which slowed engineering QA.',
   'mgr-01', 'Elena Vance', '2026-09-29T16:50:00Z'),
  ('emp-03', 'Lucas Fernandez', 'Product Designer', 'Design', '2026-10', 4, 4, 3,
   'Visual polish remains strong. Still working on sharing work-in-progress earlier instead of waiting for final review.',
   'mgr-01', 'Elena Vance', '2026-10-30T15:35:00Z'),
  ('emp-03', 'Lucas Fernandez', 'Product Designer', 'Design', '2026-11', 4, 5, 4,
   'Started running mid-sprint design critiques with engineering—big improvement in cross-team alignment.',
   'mgr-01', 'Elena Vance', '2026-11-28T17:30:00Z'),

  -- Hannah Kim (emp-04)
  ('emp-04', 'Hannah Kim', 'QA Automation Lead', 'Quality', '2026-10', 5, 5, 5,
   'Expanded end-to-end Playwright coverage to 88% of checkout flows and triaged release blockers calmly.',
   'mgr-01', 'Elena Vance', '2026-10-30T15:45:00Z'),
  ('emp-04', 'Hannah Kim', 'QA Automation Lead', 'Quality', '2026-11', 5, 5, 4,
   'Caught three subtle race conditions prior to deploy. Consider delegating smoke-test maintenance to spread knowledge.',
   'mgr-01', 'Elena Vance', '2026-11-28T17:40:00Z'),

  -- Marcus Chen (emp-05)
  ('emp-05', 'Marcus Chen', 'Platform Engineer', 'Engineering', '2026-10', 3, 4, 4,
   'Solid Terraform cleanup, though two PRs required multiple review rounds due to missing rollback notes.',
   'mgr-01', 'Elena Vance', '2026-10-30T16:00:00Z'),
  ('emp-05', 'Marcus Chen', 'Platform Engineer', 'Engineering', '2026-11', 4, 4, 5,
   'Great pairing with Priya on DB backups and noticeably cleaner PR descriptions this month.',
   'mgr-01', 'Elena Vance', '2026-11-28T17:45:00Z'),

  -- Sofia Rossi (emp-06)
  ('emp-06', 'Sofia Rossi', 'Data Analyst', 'Analytics', '2026-10', 4, 5, 5,
   'Built the retention cohort dashboard ahead of board prep and walked stakeholders through caveats clearly.',
   'mgr-01', 'Elena Vance', '2026-10-30T16:10:00Z'),
  ('emp-06', 'Sofia Rossi', 'Data Analyst', 'Analytics', '2026-11', 5, 5, 5,
   'Automated weekly KPI digests and spotted a tracking anomaly before it skewed Q4 reporting.',
   'mgr-01', 'Elena Vance', '2026-11-28T17:55:00Z'),

  -- Daniel Okafor (emp-07)
  ('emp-07', 'Daniel Okafor', 'Customer Success Specialist', 'Operations', '2026-10', 4, 4, 5,
   'Maintained 96% CSAT across 42 enterprise tickets and documented recurring onboarding friction.',
   'mgr-01', 'Elena Vance', '2026-10-30T16:20:00Z'),
  ('emp-07', 'Daniel Okafor', 'Customer Success Specialist', 'Operations', '2026-11', 4, 3, 5,
   'Teammates praised his escalation handoffs, though two late shift starts affected morning queue coverage.',
   'mgr-01', 'Elena Vance', '2026-11-28T18:05:00Z'),

  -- Chloe Dubois (emp-08)
  ('emp-08', 'Chloe Dubois', 'UX Researcher', 'Design', '2026-11', 5, 5, 4,
   'Synthesized 14 customer interviews into sharp usability fixes that directly informed December sprint scope.',
   'mgr-01', 'Elena Vance', '2026-11-28T18:15:00Z'),

  -- Ethan Brooks (emp-09)
  ('emp-09', 'Ethan Brooks', 'DevOps Engineer', 'Engineering', '2026-11', 4, 4, 4,
   'Cut CI build duration by 40% via caching improvements. Next focus: document incident runbooks for on-call.',
   'mgr-01', 'Elena Vance', '2026-11-28T18:20:00Z'),

  -- Mei-Ling Wu (emp-10)
  ('emp-10', 'Mei-Ling Wu', 'Product Manager', 'Product', '2026-11', 5, 5, 5,
   'Kept Q4 roadmap trade-offs transparent across engineering and ops; stakeholder alignment was seamless.',
   'mgr-01', 'Elena Vance', '2026-11-28T18:25:00Z'),

  -- Noah Patel (emp-11)
  ('emp-11', 'Noah Patel', 'Full-Stack Developer', 'Engineering', '2026-11', 3, 4, 3,
   'Delivered core CRUD endpoints on schedule, but skipped unit tests on edge cases and missed two async check-ins.',
   'mgr-01', 'Elena Vance', '2026-11-28T18:30:00Z'),

  -- Amara Diallo (emp-12)
  ('emp-12', 'Amara Diallo', 'People Operations Partner', 'Operations', '2026-11', 5, 5, 5,
   'Rolled out updated onboarding checklists smoothly and received unanimous positive feedback from new hires.',
   'mgr-01', 'Elena Vance', '2026-11-28T18:35:00Z')
on conflict (employee_id, review_month) do nothing;


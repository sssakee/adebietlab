// Tables added after the first release. Created on first use, so the live database (Supabase) needs
// no manual migration; db/schema.sql has the same definitions for a fresh setup.
import "server-only";
import { sql } from "./db";

const DDL = `
create table if not exists app.points_log (
  student_id uuid not null references app.profiles on delete cascade,
  points int not null,
  reason text not null default '',
  at timestamptz not null default now()
);
create index if not exists points_log_at on app.points_log (at);
create table if not exists app.quiz_results (
  student_id uuid not null references app.profiles on delete cascade,
  quiz text not null,
  best int not null default 0,
  total int not null,
  updated_at timestamptz not null default now(),
  primary key (student_id, quiz)
);
create table if not exists app.words (
  student_id uuid not null references app.profiles on delete cascade,
  word text not null,
  meaning text not null,
  source text not null default 'sozdik',
  added_at timestamptz not null default now(),
  primary key (student_id, word)
);
create table if not exists app.reading_plans (
  student_id uuid primary key references app.profiles on delete cascade,
  plan jsonb not null,
  created_at timestamptz not null default now()
);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'lab_works_kind_check' and pg_get_constraintdef(oid) like '%soni%') then
    alter table app.lab_works drop constraint if exists lab_works_kind_check;
    alter table app.lab_works add constraint lab_works_kind_check check (kind in ('olen', 'char_map', 'egerde', 'zheli', 'soni', 'hat'));
  end if;
end $$;
alter table app.task_sets add column if not exists kind text not null default 'lesson' check (kind in ('lesson', 'bzhb', 'tzhb'));
alter table app.task_sets add column if not exists inclusive boolean not null default false;
alter table app.class_members add column if not exists inclusive boolean not null default false;
alter table app.task_sets add column if not exists parent_id uuid references app.task_sets on delete cascade;
alter table app.assignments add column if not exists audience text not null default 'all' check (audience in ('all', 'regular', 'inclusive'));
alter table app.submissions add column if not exists ai_graded boolean not null default false;
create table if not exists app.mistake_notes (
  task_id uuid not null references app.tasks on delete cascade,
  answer text not null,
  explanation text not null,
  created_at timestamptz not null default now(),
  primary key (task_id, answer)
);
alter table app.mistake_notes enable row level security;
create table if not exists app.class_notes (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references app.classes on delete cascade,
  text text not null check (length(text) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists class_notes_class on app.class_notes (class_id, created_at desc);
alter table app.class_notes enable row level security;
create table if not exists app.work_ai (
  work_id uuid not null references app.works on delete cascade,
  kind text not null check (kind in ('simple', 'deep', 'check')),
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (work_id, kind)
);
alter table app.work_ai enable row level security;
alter table app.assignments add column if not exists opens_at timestamptz;
alter table app.submissions add column if not exists revisions jsonb not null default '{}';
alter table app.classes add column if not exists goal int check (goal between 10 and 100000);
alter table app.points_log enable row level security;
alter table app.quiz_results enable row level security;
alter table app.words enable row level security;
alter table app.reading_plans enable row level security;
`;

let ready: Promise<unknown> | undefined;

/** Runs once per server process; a failure is retried on the next request. */
export const ensureFeatures = () =>
  (ready ??= sql.unsafe(DDL).simple().catch((e) => {
    ready = undefined;
    throw e;
  }));

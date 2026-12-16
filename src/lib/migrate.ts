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
create table if not exists app.work_audio (
  work_id uuid primary key references app.works on delete cascade,
  mp3 bytea not null,
  created_at timestamptz not null default now()
);

create table if not exists app.task_hints (
  task_id uuid primary key references app.tasks on delete cascade,
  steps jsonb not null,
  created_at timestamptz not null default now()
);
create table if not exists app.hint_steps (
  student_id uuid not null references app.profiles on delete cascade,
  task_id uuid not null references app.tasks on delete cascade,
  steps int not null check (steps between 1 and 3),
  primary key (student_id, task_id)
);

create table if not exists app.class_rewards (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references app.classes on delete cascade,
  title text not null check (length(title) between 2 and 80),
  cost int not null check (cost between 1 and 5000),
  created_at timestamptz not null default now()
);
create table if not exists app.reward_claims (
  id uuid primary key default gen_random_uuid(),
  reward_id uuid not null references app.class_rewards on delete cascade,
  student_id uuid not null references app.profiles on delete cascade,
  cost int not null,
  status text not null default 'asked' check (status in ('asked', 'given')),
  at timestamptz not null default now()
);

create table if not exists app.student_questions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references app.classes on delete cascade,
  author_id uuid not null references app.profiles on delete cascade,
  q text not null check (length(q) between 8 and 300),
  options jsonb not null,
  answer int not null check (answer between 0 and 3),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists app.set_likes (
  set_id uuid not null references app.task_sets on delete cascade,
  teacher_id uuid not null references app.profiles on delete cascade,
  primary key (set_id, teacher_id)
);
alter table app.profiles add column if not exists avatar jsonb not null default '{}';
alter table app.class_members add column if not exists clan smallint check (clan between 0 and 3);
alter table app.task_sets add column if not exists shared boolean not null default false;
alter table app.task_sets add column if not exists review jsonb;
alter table app.submissions add column if not exists reviewed_at timestamptz;
alter table app.work_audio enable row level security;
alter table app.task_hints enable row level security;
alter table app.hint_steps enable row level security;
alter table app.class_rewards enable row level security;
alter table app.reward_claims enable row level security;
alter table app.student_questions enable row level security;
alter table app.set_likes enable row level security;
create table if not exists app.submission_audio (
  submission_id uuid primary key references app.submissions on delete cascade,
  audio bytea not null,
  mime text not null,
  created_at timestamptz not null default now()
);
alter table app.submission_audio enable row level security;
alter table app.profiles add column if not exists goal text check (goal in ('ubt', 'poet', 'fun'));
create table if not exists app.reflections (
  student_id uuid not null references app.profiles on delete cascade,
  week date not null,
  liked text not null,
  hard text not null,
  plan text not null,
  tip jsonb not null,
  created_at timestamptz not null default now(),
  primary key (student_id, week)
);
alter table app.reflections enable row level security;
create table if not exists app.due_extensions (
  assignment_id uuid not null references app.assignments on delete cascade,
  student_id uuid not null references app.profiles on delete cascade,
  due_at date not null,
  primary key (assignment_id, student_id)
);
alter table app.due_extensions enable row level security;
create table if not exists app.undo_log (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references app.profiles on delete cascade,
  tbl text not null check (tbl in ('tasks', 'class_notes')),
  data jsonb not null,
  label text not null,
  created_at timestamptz not null default now()
);
alter table app.undo_log enable row level security;
create table if not exists app.ai_health (
  day date not null default current_date,
  model text not null,
  ok int not null default 0,
  failed int not null default 0,
  fallback int not null default 0,
  ms bigint not null default 0,  -- total answer time of the successful calls
  last_error text,
  primary key (day, model)
);
alter table app.ai_health enable row level security;
create table if not exists app.tts_cache (
  hash text primary key,  -- sha256 of provider, voice and text: one text is spoken once
  mp3 bytea not null,
  created_at timestamptz not null default now()
);
alter table app.tts_cache enable row level security;
create index if not exists points_log_student on app.points_log (student_id, at);
create index if not exists submissions_student on app.submissions (student_id);
create index if not exists assignments_class on app.assignments (class_id, created_at desc);
create index if not exists tasks_set on app.tasks (set_id, position);
create index if not exists class_members_student on app.class_members (student_id);
create index if not exists classes_teacher on app.classes (teacher_id);
create index if not exists task_sets_teacher on app.task_sets (teacher_id);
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

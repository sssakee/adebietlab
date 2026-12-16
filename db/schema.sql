-- ӘдебиетLab schema. Re-runnable: drops and recreates everything.
-- The browser never talks to the database: all access goes through the Next.js server,
-- which checks the role on every request (src/lib/auth.ts). RLS is still enabled on every
-- table with no policies, so Supabase's public anon/REST access sees nothing.

drop schema if exists app cascade;
create schema app;
set search_path = app, public;

create table profiles (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('teacher', 'student')),
  full_name text not null,
  email text unique,               -- teachers only
  password_hash text,              -- teachers only
  pin_hash text,                   -- students only (4-digit PIN, hashed)
  points int not null default 0,
  avatar jsonb not null default '{}',  -- students: the national items they chose to wear
  created_at timestamptz not null default now()
);

create table classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references profiles on delete cascade,
  name text not null,
  grade int not null check (grade between 5 and 11),
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{6}$'),
  goal int check (goal between 10 and 100000),  -- class goal: discoveries this month
  created_at timestamptz not null default now()
);

create table class_members (
  class_id uuid not null references classes on delete cascade,
  student_id uuid not null references profiles on delete cascade,
  primary key (class_id, student_id),
  clan smallint check (clan between 0 and 3),  -- the class team (ру) the teacher put the student in
  inclusive boolean not null default false  -- the teacher marked this student as needing the inclusive version
);

create table works (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  author text not null,
  author_years text,
  genre text not null,
  grades int[] not null default '{}',
  summary text not null default '',
  text text,                       -- only public-domain texts from a checked source
  text_source text,
  read_url text,                   -- where to read the full text: a library page, the text is linked, not copied
  is_public_domain boolean not null default false,
  lab jsonb not null default '{}'  -- data for lab tools (poem lines, characters, reference map, «Егер...» question)
);

-- Built-in methods have owner_id null; a teacher's own methods are visible only to that teacher.
create table methods (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null,
  instructions text not null,
  example text not null default '',
  owner_id uuid references profiles on delete cascade
);

create table task_sets (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references profiles on delete cascade,
  method_id uuid not null references methods,
  work_id uuid references works,
  title text not null,
  material_text text not null,
  grade int not null,
  objective text not null default '',
  level text not null check (level in ('A', 'B', 'C')),
  status text not null default 'draft' check (status in ('draft', 'approved')),
  ai_generated boolean not null default true,
  ai_note text not null default '',
  created_at timestamptz not null default now(),
  kind text not null default 'lesson' check (kind in ('lesson', 'bzhb', 'tzhb')), -- сабақтық, БЖБ, ТЖБ
  inclusive boolean not null default false,    -- adapted for students with special educational needs
  parent_id uuid references task_sets on delete cascade,  -- an inclusive version points at the set it adapts
  shared boolean not null default false,  -- in the school's shared bank
  review jsonb  -- the AI's second check of the generated set
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references task_sets on delete cascade,
  position int not null,
  type text not null,
  prompt text not null,
  options jsonb not null default '[]',
  answer_key jsonb,
  criteria text not null,
  points int not null,
  source_ref text not null default ''
);

-- kind 'tasks' → a task set; kind 'lab' → lab tools on a work.
create table assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes on delete cascade,
  kind text not null check (kind in ('tasks', 'lab')),
  set_id uuid references task_sets on delete cascade,
  work_id uuid references works,
  lab_tools text[] not null default '{}',
  due_at date,
  ai_mode text not null default 'limited' check (ai_mode in ('off', 'limited', 'full')),
  created_at timestamptz not null default now(),
  -- who sees it: everyone, or (when the set has an inclusive version) only the regular / only the inclusive students
  audience text not null default 'all' check (audience in ('all', 'regular', 'inclusive')),
  opens_at timestamptz,  -- scheduled: students see it only from this moment
  check ((kind = 'tasks' and set_id is not null) or (kind = 'lab' and work_id is not null))
);

create table submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references assignments on delete cascade,
  student_id uuid not null references profiles on delete cascade,
  answers jsonb not null default '{}',
  auto_scores jsonb not null default '{}',     -- task id → points (closed tasks)
  ai_suggestions jsonb not null default '{}',  -- task id → { suggested_score, feedback }
  teacher_scores jsonb not null default '{}',  -- task id → points (open tasks)
  feedback text not null default '',
  status text not null default 'submitted' check (status in ('submitted', 'graded')),
  used_ai_hint boolean not null default false,
  submitted_at timestamptz not null default now(),
  ai_graded boolean not null default false,    -- the AI checked it; false once the teacher saves their own grade
  revisions jsonb not null default '{}',       -- task id → { before, before_score }: one rewrite after the AI feedback
  reviewed_at timestamptz,                     -- the teacher looked at the work (confirmed the AI's mark or changed it)
  unique (assignment_id, student_id)
);

-- Lab tool results. kind: 'olen' | 'char_map' | 'egerde' | 'zheli' (оқиға желісі) | 'soni' (соңын өзгерту) | 'hat' (кейіпкерге хат).
create table lab_works (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles on delete cascade,
  work_id uuid not null references works,
  kind text not null constraint lab_works_kind_check check (kind in ('olen', 'char_map', 'egerde', 'zheli', 'soni', 'hat')),
  data jsonb not null default '{}',
  result jsonb not null default '{}',
  teacher_scores int[],            -- «Егер...», «соңы», «хат»: 3 criteria × 0–2
  shared boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (student_id, work_id, kind)
);

create table lab_votes (
  lab_work_id uuid not null references lab_works on delete cascade,
  student_id uuid not null references profiles on delete cascade,
  primary key (lab_work_id, student_id)
);

-- Chat content is not stored at all: the teacher never reads it and nothing expires.
-- Only counters for the daily limit and token cost, plus the "used AI hint" mark.
create table ai_usage (
  user_id uuid not null references profiles on delete cascade,
  day date not null default current_date,
  requests int not null default 0,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  primary key (user_id, day)
);

create table ai_hints (
  assignment_id uuid not null references assignments on delete cascade,
  student_id uuid not null references profiles on delete cascade,
  primary key (assignment_id, student_id)
);

-- Failed sign-ins per account and per IP (src/lib/limit.ts). The app also creates it on first use.
create table login_attempts (
  key text primary key,
  fails int not null default 0,
  reset_at timestamptz not null
);

-- Points with the time they were earned: the weekly rating sums this week's rows.
create table points_log (
  student_id uuid not null references profiles on delete cascade,
  points int not null,
  reason text not null default '',
  at timestamptz not null default now()
);
create index points_log_at on points_log (at);

-- Best score per quiz: a work slug, or 'kun:YYYY-MM-DD' for the daily quiz.
create table quiz_results (
  student_id uuid not null references profiles on delete cascade,
  quiz text not null,
  best int not null default 0,
  total int not null,
  updated_at timestamptz not null default now(),
  primary key (student_id, quiz)
);

-- The student's own dictionary. source: 'sozdik' (our glossary) or 'ai' (an AI explanation, marked as such).
create table words (
  student_id uuid not null references profiles on delete cascade,
  word text not null,
  meaning text not null,
  source text not null default 'sozdik',
  added_at timestamptz not null default now(),
  primary key (student_id, word)
);

-- The latest AI reading plan, kept for a day so a reload does not spend the daily AI quota.
create table reading_plans (
  student_id uuid primary key references profiles on delete cascade,
  plan jsonb not null,
  created_at timestamptz not null default now()
);

-- «Неге қате?»: one AI explanation per task and wrong answer, shared by every student who gave it.
create table mistake_notes (
  task_id uuid not null references tasks on delete cascade,
  answer text not null,
  explanation text not null,
  created_at timestamptz not null default now(),
  primary key (task_id, answer)
);

-- AI results about a work that are the same for every student (adapted summary, comprehension check): made once, kept.
create table work_ai (
  work_id uuid not null references works on delete cascade,
  kind text not null check (kind in ('simple', 'deep', 'check')),
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (work_id, kind)
);

-- Short teacher announcements, shown on the students' home page for a week.
create table class_notes (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes on delete cascade,
  text text not null check (length(text) between 1 and 500),
  created_at timestamptz not null default now()
);
create index class_notes_class on class_notes (class_id, created_at desc);

-- Audio overview of a work (its summary read by a narrator), made once.
create table work_audio (
  work_id uuid primary key references works on delete cascade,
  mp3 bytea not null,
  created_at timestamptz not null default now()
);

-- «Ойлан»: three hint steps per task, made once by the AI; hint_steps counts how far each student opened them.
create table task_hints (
  task_id uuid primary key references tasks on delete cascade,
  steps jsonb not null,
  created_at timestamptz not null default now()
);
create table hint_steps (
  student_id uuid not null references profiles on delete cascade,
  task_id uuid not null references tasks on delete cascade,
  steps int not null check (steps between 1 and 3),
  primary key (student_id, task_id)
);

-- Teacher rewards a student can exchange points for, and the requests.
create table class_rewards (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes on delete cascade,
  title text not null check (length(title) between 2 and 80),
  cost int not null check (cost between 1 and 5000),
  created_at timestamptz not null default now()
);
create table reward_claims (
  id uuid primary key default gen_random_uuid(),
  reward_id uuid not null references class_rewards on delete cascade,
  student_id uuid not null references profiles on delete cascade,
  cost int not null,
  status text not null default 'asked' check (status in ('asked', 'given')),
  at timestamptz not null default now()
);

-- Quiz questions written by students; the class plays them once the teacher approves.
create table student_questions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes on delete cascade,
  author_id uuid not null references profiles on delete cascade,
  q text not null check (length(q) between 8 and 300),
  options jsonb not null,
  answer int not null check (answer between 0 and 3),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

-- The school's shared bank: teachers who found a shared set useful.
create table set_likes (
  set_id uuid not null references task_sets on delete cascade,
  teacher_id uuid not null references profiles on delete cascade,
  primary key (set_id, teacher_id)
);

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'app' loop
    execute format('alter table app.%I enable row level security', t);
  end loop;
end $$;

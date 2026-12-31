-- 하루한쪽 일본문학: 공용 역할, 작품, 개인 기록 테이블과 접근 권한 (PRD 8장)
-- 새 테이블에는 anon, authenticated에 truncate 등 일부 권한이 자동으로 붙으므로
-- 테이블마다 revoke all 후 필요한 권한만 grant 한다.

-- 1. 공용: 앱별 역할 ---------------------------------------------------------

create table public.common_app_members (
  user_id uuid not null references auth.users (id) on delete cascade,
  app_key text not null,
  role text not null check (role in ('admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (user_id, app_key)
);
alter table public.common_app_members enable row level security;
revoke all on public.common_app_members from anon, authenticated;
grant select on public.common_app_members to authenticated;
create policy common_app_members_select_own on public.common_app_members
  for select to authenticated using (user_id = (select auth.uid()));

create schema if not exists private;
grant usage on schema private to authenticated;

create function private.bungaku_has_role(allowed text[])
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.common_app_members m
    where m.user_id = (select auth.uid())
      and m.app_key = 'bungaku'
      and m.role = any (allowed)
  );
$$;
revoke all on function private.bungaku_has_role(text[]) from public;
grant execute on function private.bungaku_has_role(text[]) to authenticated;

-- 2. 작품 (관리자만 쓰기) ----------------------------------------------------

create table public.bungaku_works (
  id uuid primary key default gen_random_uuid(),
  title_ja text not null,
  title_reading text not null,
  title_ko text not null,
  intro_ko text not null default '',
  author text not null,
  author_ko text not null,
  author_intro_ko text not null default '',
  author_death_year integer,
  level text not null check (level in ('N5', 'N4', 'N3', 'N2', 'N1')),
  text_type text not null check (text_type in ('original', 'adapted')),
  source_info jsonb not null default '{}',
  characters jsonb not null default '[]' check (jsonb_typeof(characters) = 'array'),
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'ready', 'public')),
  review_badge text check (review_badge in ('ai', 'ai_admin')),
  change_note_ko text not null default '',
  content_version integer not null default 1 check (content_version > 0),
  created_at timestamptz not null default now()
);

-- 원문과 검수 기록. RLS는 열을 숨길 수 없어 관리자 전용 테이블로 나눈다.
create table public.bungaku_work_sources (
  work_id uuid primary key references public.bungaku_works (id) on delete cascade,
  source_text text not null,
  review_info jsonb not null default '{}',
  copyright_check jsonb not null default '{}'
);

create table public.bungaku_episodes (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.bungaku_works (id) on delete cascade,
  episode_no integer not null check (episode_no > 0),
  title_ko text not null default '',
  headline_ko text not null default '',
  quote_ja text not null default '',
  recap_ko text not null default '',
  char_count integer not null default 0 check (char_count >= 0),
  unique (work_id, episode_no)
);

create table public.bungaku_sentences (
  id uuid primary key default gen_random_uuid(),
  episode_id uuid not null references public.bungaku_episodes (id) on delete cascade,
  position integer not null check (position > 0),
  text_ja text not null,
  tokens jsonb not null default '[]' check (jsonb_typeof(tokens) = 'array'),
  translation_ko text not null default '',
  tts_text text,
  unique (episode_id, position)
);

create table public.bungaku_glosses (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.bungaku_works (id) on delete cascade,
  base_form text not null,
  reading text not null default '',
  meaning_ko text not null,
  note_ko text not null default '',
  modern_form text,
  kind text not null default 'word' check (kind in ('word', 'archaic'))
);
create index bungaku_glosses_work_id_idx on public.bungaku_glosses (work_id);

alter table public.bungaku_works enable row level security;
alter table public.bungaku_work_sources enable row level security;
alter table public.bungaku_episodes enable row level security;
alter table public.bungaku_sentences enable row level security;
alter table public.bungaku_glosses enable row level security;

revoke all on public.bungaku_works, public.bungaku_work_sources, public.bungaku_episodes,
  public.bungaku_sentences, public.bungaku_glosses from anon, authenticated;
grant select, insert, update, delete on public.bungaku_works, public.bungaku_work_sources,
  public.bungaku_episodes, public.bungaku_sentences, public.bungaku_glosses to authenticated;

-- 읽기: 관리자는 모두, 회원은 공개 작품만
create policy bungaku_works_select on public.bungaku_works
  for select to authenticated using (
    (select private.bungaku_has_role(array['admin']))
    or (status = 'public' and (select private.bungaku_has_role(array['member'])))
  );
-- 아래 세 테이블은 위 정책을 이어받는다. 볼 수 있는 작품에 속한 행만 보인다.
create policy bungaku_episodes_select on public.bungaku_episodes
  for select to authenticated using (work_id in (select w.id from public.bungaku_works w));
create policy bungaku_glosses_select on public.bungaku_glosses
  for select to authenticated using (work_id in (select w.id from public.bungaku_works w));
create policy bungaku_sentences_select on public.bungaku_sentences
  for select to authenticated using (episode_id in (select e.id from public.bungaku_episodes e));

-- 쓰기: 관리자만
create policy bungaku_works_insert on public.bungaku_works
  for insert to authenticated with check ((select private.bungaku_has_role(array['admin'])));
create policy bungaku_works_update on public.bungaku_works
  for update to authenticated using ((select private.bungaku_has_role(array['admin'])));
create policy bungaku_works_delete on public.bungaku_works
  for delete to authenticated using ((select private.bungaku_has_role(array['admin'])));

create policy bungaku_episodes_insert on public.bungaku_episodes
  for insert to authenticated with check ((select private.bungaku_has_role(array['admin'])));
create policy bungaku_episodes_update on public.bungaku_episodes
  for update to authenticated using ((select private.bungaku_has_role(array['admin'])));
create policy bungaku_episodes_delete on public.bungaku_episodes
  for delete to authenticated using ((select private.bungaku_has_role(array['admin'])));

create policy bungaku_sentences_insert on public.bungaku_sentences
  for insert to authenticated with check ((select private.bungaku_has_role(array['admin'])));
create policy bungaku_sentences_update on public.bungaku_sentences
  for update to authenticated using ((select private.bungaku_has_role(array['admin'])));
create policy bungaku_sentences_delete on public.bungaku_sentences
  for delete to authenticated using ((select private.bungaku_has_role(array['admin'])));

create policy bungaku_glosses_insert on public.bungaku_glosses
  for insert to authenticated with check ((select private.bungaku_has_role(array['admin'])));
create policy bungaku_glosses_update on public.bungaku_glosses
  for update to authenticated using ((select private.bungaku_has_role(array['admin'])));
create policy bungaku_glosses_delete on public.bungaku_glosses
  for delete to authenticated using ((select private.bungaku_has_role(array['admin'])));

create policy bungaku_work_sources_admin on public.bungaku_work_sources
  for all to authenticated using ((select private.bungaku_has_role(array['admin'])));

-- 3. 개인 기록 (본인만 읽기·쓰기) --------------------------------------------
-- id와 updated_at은 기기에서 만든 값을 그대로 받는다(PRD 8.7 동기화 규칙).
-- 기록이 있는 작품과 회차는 지울 수 없다. 내릴 때는 status를 바꾼다.

create table public.bungaku_readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  work_id uuid not null references public.bungaku_works (id),
  round_no integer not null default 1 check (round_no > 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_id, work_id, round_no),
  unique (id, user_id)
);
create index bungaku_readings_work_id_idx on public.bungaku_readings (work_id);

create table public.bungaku_progress (
  reading_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  episode_id uuid not null references public.bungaku_episodes (id),
  last_sentence_id uuid references public.bungaku_sentences (id) on delete set null,
  completed_at timestamptz,
  read_date date,
  updated_at timestamptz not null default now(),
  primary key (reading_id, episode_id),
  -- 다른 사람의 회독에 기록을 붙일 수 없게 한다
  foreign key (reading_id, user_id)
    references public.bungaku_readings (id, user_id) on delete cascade
);
create index bungaku_progress_user_id_idx on public.bungaku_progress (user_id);
create index bungaku_progress_episode_id_idx on public.bungaku_progress (episode_id);
create index bungaku_progress_last_sentence_id_idx on public.bungaku_progress (last_sentence_id);

create table public.bungaku_known_words (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  base_form text not null,
  reading text not null default '',
  is_known boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, base_form, reading)
);

create table public.bungaku_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  preferences jsonb not null default '{}' check (jsonb_typeof(preferences) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.bungaku_readings enable row level security;
alter table public.bungaku_progress enable row level security;
alter table public.bungaku_known_words enable row level security;
alter table public.bungaku_settings enable row level security;

revoke all on public.bungaku_readings, public.bungaku_progress,
  public.bungaku_known_words, public.bungaku_settings from anon, authenticated;
grant select, insert, update, delete on public.bungaku_readings, public.bungaku_progress,
  public.bungaku_known_words, public.bungaku_settings to authenticated;

-- with check를 생략하면 using 조건이 쓰기에도 그대로 적용된다
create policy bungaku_readings_own on public.bungaku_readings
  for all to authenticated using (
    user_id = (select auth.uid())
    and (select private.bungaku_has_role(array['admin', 'member'])));
create policy bungaku_progress_own on public.bungaku_progress
  for all to authenticated using (
    user_id = (select auth.uid())
    and (select private.bungaku_has_role(array['admin', 'member'])));
create policy bungaku_known_words_own on public.bungaku_known_words
  for all to authenticated using (
    user_id = (select auth.uid())
    and (select private.bungaku_has_role(array['admin', 'member'])));
create policy bungaku_settings_own on public.bungaku_settings
  for all to authenticated using (
    user_id = (select auth.uid())
    and (select private.bungaku_has_role(array['admin', 'member'])));

-- 4. Supabase 보안 점검 경고 해결 --------------------------------------------
-- 새 테이블에 RLS를 자동으로 켜는 기본 함수. 이벤트 트리거로는 계속 동작하고,
-- API로 직접 부르는 것만 막는다.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;

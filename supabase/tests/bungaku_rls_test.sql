-- 접근 권한 시험. 마지막에 rollback 하므로 시험 데이터가 남지 않는다.
-- 하나라도 어긋나면 오류로 끝나고, 모두 맞으면 통과한 수를 보여 준다.
begin;

create temp table results (label text, expected text, actual text);

-- 주어진 사용자로 sql을 실행한다. 결과는 처리한 행 수 또는 오류 코드이며, 바꾼 내용은 매번 되돌린다.
-- 42501 = 권한 없음, 23503 = 참조 오류
create function pg_temp.check_as(who text, sql text, expected text) returns void
language plpgsql as $$
declare
  n bigint;
  actual text;
  ids constant jsonb := '{
    "admin":  "aaaaaaaa-0000-4000-8000-000000000001",
    "member": "aaaaaaaa-0000-4000-8000-000000000002",
    "other":  "aaaaaaaa-0000-4000-8000-000000000003",
    "norole": "aaaaaaaa-0000-4000-8000-000000000004"}';
begin
  begin
    perform set_config('request.jwt.claims',
      case when who = 'anon' then '' else jsonb_build_object('sub', ids ->> who)::text end, true);
    perform set_config('role', case when who = 'anon' then 'anon' else 'authenticated' end, true);
    execute sql;
    get diagnostics n = row_count;
    raise exception using errcode = 'ZZ000', message = n::text;
  exception when others then
    actual := case when sqlstate = 'ZZ000' then sqlerrm else sqlstate end;
  end;
  insert into results values (who || ': ' || sql, expected, actual);
end $$;

-- 준비: 사용자 4명(관리자, 회원, 다른 회원, 역할 없음)과 공개·미공개 작품 하나씩
insert into auth.users (id, email)
select ('aaaaaaaa-0000-4000-8000-00000000000' || n)::uuid, 'rls-test-' || n || '@example.invalid'
from generate_series(1, 4) n;
insert into public.common_app_members (user_id, app_key, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'bungaku', 'admin'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'bungaku', 'member'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'bungaku', 'member'),
  -- 다른 앱의 관리자는 이 앱에서 역할이 없는 것과 같다
  ('aaaaaaaa-0000-4000-8000-000000000004', 'other-app', 'admin');

insert into public.bungaku_works
  (id, title_ja, title_reading, title_ko, author, author_ko, level, text_type, status)
select ('bbbbbbbb-0000-4000-8000-00000000000' || n)::uuid, 't', 't', 't', 'a', 'a', 'N3', 'original', s
from (values (1, 'public'), (2, 'ready')) v (n, s);
insert into public.bungaku_work_sources (work_id, source_text)
select ('bbbbbbbb-0000-4000-8000-00000000000' || n)::uuid, 's' from generate_series(1, 2) n;
insert into public.bungaku_episodes (id, work_id, episode_no)
select ('cccccccc-0000-4000-8000-00000000000' || n)::uuid,
  ('bbbbbbbb-0000-4000-8000-00000000000' || n)::uuid, 1 from generate_series(1, 2) n;
insert into public.bungaku_sentences (id, episode_id, position, text_ja)
select ('dddddddd-0000-4000-8000-00000000000' || n)::uuid,
  ('cccccccc-0000-4000-8000-00000000000' || n)::uuid, 1, 's' from generate_series(1, 2) n;
insert into public.bungaku_glosses (work_id, base_form, meaning_ko)
select ('bbbbbbbb-0000-4000-8000-00000000000' || n)::uuid, 'g', 'm' from generate_series(1, 2) n;

-- 관리자, 회원, 다른 회원의 개인 기록 하나씩
insert into public.bungaku_readings (id, user_id, work_id)
select ('eeeeeeee-0000-4000-8000-00000000000' || n)::uuid,
  ('aaaaaaaa-0000-4000-8000-00000000000' || n)::uuid,
  'bbbbbbbb-0000-4000-8000-000000000001' from generate_series(1, 3) n;
insert into public.bungaku_progress (reading_id, user_id, episode_id)
select id, user_id, 'cccccccc-0000-4000-8000-000000000001' from public.bungaku_readings
where id::text like 'eeeeeeee-0000-4000-8000-%';
insert into public.bungaku_known_words (user_id, base_form, is_known)
select ('aaaaaaaa-0000-4000-8000-00000000000' || n)::uuid, 'w', true from generate_series(1, 3) n;
insert into public.bungaku_settings (user_id)
select ('aaaaaaaa-0000-4000-8000-00000000000' || n)::uuid from generate_series(1, 3) n;

-- 시험 데이터만 세도록 조건을 붙인다. 실제 데이터가 있어도 결과가 같다.
do $$
declare
  t record;
  filter text;
begin
  -- 작품 자료: 회원은 공개 작품만 읽고, 쓰기는 관리자만
  for t in select * from (values
    ('bungaku_works', 'id', 'bbbbbbbb', 'title_ko', 1),
    ('bungaku_episodes', 'work_id', 'bbbbbbbb', 'title_ko', 1),
    ('bungaku_sentences', 'episode_id', 'cccccccc', 'text_ja', 1),
    ('bungaku_glosses', 'work_id', 'bbbbbbbb', 'meaning_ko', 1),
    ('bungaku_work_sources', 'work_id', 'bbbbbbbb', 'source_text', 0)
  ) v (name, key, prefix, col, member_rows)
  loop
    filter := format(' where %I::text like %L', t.key, t.prefix || '-0000-4000-8000-%');
    perform pg_temp.check_as('anon', 'select 1 from public.' || t.name || filter, '42501');
    perform pg_temp.check_as('norole', 'select 1 from public.' || t.name || filter, '0');
    perform pg_temp.check_as('member', 'select 1 from public.' || t.name || filter, t.member_rows::text);
    perform pg_temp.check_as('admin', 'select 1 from public.' || t.name || filter, '2');

    perform pg_temp.check_as('anon', format('update public.%I set %I = ''x''', t.name, t.col) || filter, '42501');
    perform pg_temp.check_as('norole', format('update public.%I set %I = ''x''', t.name, t.col) || filter, '0');
    perform pg_temp.check_as('member', format('update public.%I set %I = ''x''', t.name, t.col) || filter, '0');
    perform pg_temp.check_as('admin', format('update public.%I set %I = ''x''', t.name, t.col) || filter, '2');

    perform pg_temp.check_as('anon', 'delete from public.' || t.name || filter, '42501');
    perform pg_temp.check_as('norole', 'delete from public.' || t.name || filter, '0');
    perform pg_temp.check_as('member', 'delete from public.' || t.name || filter, '0');
  end loop;

  -- 개인 기록: 관리자도 본인 것만
  for t in select * from (values
    ('bungaku_readings', 'started_at = now()'),
    ('bungaku_progress', 'updated_at = now()'),
    ('bungaku_known_words', 'is_known = false'),
    ('bungaku_settings', 'updated_at = now()')
  ) v (name, assign)
  loop
    filter := ' where user_id::text like ''aaaaaaaa-0000-4000-8000-%''';
    perform pg_temp.check_as('anon', 'select 1 from public.' || t.name || filter, '42501');
    perform pg_temp.check_as('norole', 'select 1 from public.' || t.name || filter, '0');
    perform pg_temp.check_as('member', 'select 1 from public.' || t.name || filter, '1');
    perform pg_temp.check_as('admin', 'select 1 from public.' || t.name || filter, '1');
    perform pg_temp.check_as('member', 'update public.' || t.name || ' set ' || t.assign || filter, '1');
    perform pg_temp.check_as('admin', 'update public.' || t.name || ' set ' || t.assign || filter, '1');
    perform pg_temp.check_as('member', 'delete from public.' || t.name || filter, '1');
    -- 내 기록을 다른 사람 것으로 바꿀 수 없다
    perform pg_temp.check_as('member', 'update public.' || t.name
      || ' set user_id = ''aaaaaaaa-0000-4000-8000-000000000004''' || filter, '42501');
  end loop;

  -- truncate는 RLS를 지나치므로 누구에게도 없어야 한다
  for t in select c.relname as name from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and (c.relname like 'bungaku\_%' or c.relname = 'common_app_members')
  loop
    perform pg_temp.check_as('anon', 'truncate public.' || t.name || ' cascade', '42501');
    perform pg_temp.check_as('admin', 'truncate public.' || t.name || ' cascade', '42501');
  end loop;
end $$;

-- 추가 쓰기
select pg_temp.check_as(who, $q$insert into public.bungaku_works
  (title_ja, title_reading, title_ko, author, author_ko, level, text_type)
  values ('t', 't', 't', 'a', 'a', 'N3', 'original')$q$, expected)
from (values ('anon', '42501'), ('norole', '42501'), ('member', '42501'), ('admin', '1')) v (who, expected);
select pg_temp.check_as(who, $q$insert into public.bungaku_episodes (work_id, episode_no)
  values ('bbbbbbbb-0000-4000-8000-000000000001', 9)$q$, expected)
from (values ('norole', '42501'), ('member', '42501'), ('admin', '1')) v (who, expected);
select pg_temp.check_as(who, $q$insert into public.bungaku_sentences (episode_id, position, text_ja)
  values ('cccccccc-0000-4000-8000-000000000001', 9, 's')$q$, expected)
from (values ('norole', '42501'), ('member', '42501'), ('admin', '1')) v (who, expected);
select pg_temp.check_as(who, $q$insert into public.bungaku_glosses (work_id, base_form, meaning_ko)
  values ('bbbbbbbb-0000-4000-8000-000000000001', 'g', 'm')$q$, expected)
from (values ('norole', '42501'), ('member', '42501'), ('admin', '1')) v (who, expected);
select pg_temp.check_as('member', $q$insert into public.bungaku_work_sources (work_id, source_text)
  values ('bbbbbbbb-0000-4000-8000-000000000001', 's')$q$, '42501');

-- 개인 기록 추가: user_id를 생략하면 본인, 다른 사람 이름으로는 불가
select pg_temp.check_as(who, $q$insert into public.bungaku_known_words (base_form, is_known)
  values ('new', true)$q$, expected)
from (values ('anon', '42501'), ('norole', '42501'), ('member', '1'), ('admin', '1')) v (who, expected);
select pg_temp.check_as(who, $q$insert into public.bungaku_known_words (user_id, base_form, is_known)
  values ('aaaaaaaa-0000-4000-8000-000000000003', 'new', true)$q$, '42501')
from (values ('member'), ('admin')) v (who);
select pg_temp.check_as('member', $q$insert into public.bungaku_readings (work_id, round_no)
  values ('bbbbbbbb-0000-4000-8000-000000000001', 2)$q$, '1');
select pg_temp.check_as('member', $q$insert into public.bungaku_progress (reading_id, episode_id)
  values ('eeeeeeee-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000002')$q$, '23503');

-- 기록이 있는 작품은 관리자도 지울 수 없고, 기록이 없으면 지울 수 있다
select pg_temp.check_as('admin', $q$delete from public.bungaku_works
  where id = 'bbbbbbbb-0000-4000-8000-000000000001'$q$, '23503');
select pg_temp.check_as('admin', $q$delete from public.bungaku_works
  where id = 'bbbbbbbb-0000-4000-8000-000000000002'$q$, '1');

-- 역할: 본인 행만 보이고 아무도 바꿀 수 없다
select pg_temp.check_as(who, 'select 1 from public.common_app_members', expected)
from (values ('anon', '42501'), ('norole', '1'), ('member', '1'), ('admin', '1')) v (who, expected);
select pg_temp.check_as(who, sql, '42501')
from (values ('norole'), ('member'), ('admin')) v (who), (values
  ($q$insert into public.common_app_members (user_id, app_key, role) values (auth.uid(), 'bungaku', 'admin')$q$),
  ($q$update public.common_app_members set role = 'admin'$q$),
  ($q$delete from public.common_app_members$q$)) s (sql);

-- 함수
select pg_temp.check_as('anon', $q$select private.bungaku_has_role(array['admin'])$q$, '42501');
insert into results
select 'rls_auto_enable 실행 권한: ' || r, 'false',
  has_function_privilege(r, 'public.rls_auto_enable()', 'execute')::text
from unnest(array['anon', 'authenticated']) r;

-- 이 앱의 모든 테이블에 RLS가 켜져 있다
insert into results
select 'RLS: ' || relname, 'true', relrowsecurity::text from pg_class
where relnamespace = 'public'::regnamespace and relkind = 'r'
  and (relname like 'bungaku\_%' or relname = 'common_app_members');

do $$
declare failed text;
begin
  select string_agg(format('%s | 예상 %s, 실제 %s', label, expected, actual), E'\n') into failed
  from results where expected is distinct from actual;
  if failed is not null then
    raise exception E'권한 시험 실패\n%', failed;
  end if;
end $$;

select count(*) as passed from results;

rollback;

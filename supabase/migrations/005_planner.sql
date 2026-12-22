-- 서진이의 뜨거운 겨울 (시간표·월 달력·독서기록·숙제)
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 안전합니다.
-- (schema.sql 에도 같은 내용이 반영되어 있어, 새로 만드는 프로젝트는 schema.sql 만 실행하면 됩니다)

create table if not exists public.planner_items (
  kind       text not null check (kind in ('classes', 'events', 'books', 'homework')),
  id         text not null check (char_length(id) between 1 and 64),
  data       jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 20000),
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);

-- 로그인한 가족(학생·부모)만 보고 고칠 수 있다. 로그인하지 않으면 아무것도 볼 수 없다.
alter table public.planner_items enable row level security;
drop policy if exists planner_all on public.planner_items;
create policy planner_all on public.planner_items for all to authenticated
  using (public.my_code() is not null) with check (public.my_code() is not null);

revoke all on public.planner_items from anon;
grant select, insert, update, delete on public.planner_items to authenticated;

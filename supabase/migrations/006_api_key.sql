-- 외부 API(AI로 단어 저장)를 공개된 번호 대신 비밀 저장 키로 확인하도록 바꾼다
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 안전합니다.
-- (schema.sql 에도 같은 내용이 반영되어 있습니다)

-- 저장 키: 원래 값은 저장하지 않고 해시만 남긴다. 화면이나 API로는 볼 수 없다.
create table if not exists public.api_keys (
  user_code  text primary key check (user_code in ('9585', '5238')),
  key_hash   text not null unique,
  created_at timestamptz not null default now()
);
alter table public.api_keys enable row level security;
revoke all on public.api_keys from public, anon, authenticated;

-- 새 저장 키 만들기 (SQL Editor에서만 실행 가능). 만들면 예전 키는 못 쓰게 된다.
--   select public.make_api_key('9585');
create or replace function public.make_api_key(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_key text := 'aice_' || replace(gen_random_uuid()::text, '-', '');
begin
  insert into public.api_keys (user_code, key_hash)
  values (p_code, encode(sha256(convert_to(v_key, 'UTF8')), 'hex'))
  on conflict (user_code) do update set key_hash = excluded.key_hash, created_at = now();
  return v_key;
end $$;
revoke all on function public.make_api_key(text) from public, anon, authenticated;

create or replace function public.api_add_words(code text, words jsonb, title text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_code    text;
  v_title   text := left(trim(coalesce(title, '')), 60);
  v_words   jsonb := '[]'::jsonb;
  v_skipped int := 0;
  v_recent  int;
  v_id      uuid := gen_random_uuid();
  x         jsonb;
  v_word    text;
  v_meaning text;
begin
  select k.user_code into v_code from public.api_keys k
   where k.key_hash = encode(sha256(convert_to(trim(coalesce(code, '')), 'UTF8')), 'hex');
  if v_code is null then
    raise exception '저장 키(code)가 올바르지 않습니다.' using errcode = '28000';
  end if;
  if jsonb_typeof(words) is distinct from 'array' then
    raise exception 'words 는 [{"word": "apple", "meaning": "사과"}] 형식의 배열이어야 합니다.' using errcode = '22023';
  end if;
  -- 너무 많이 만드는 것 막기: 번호당 1시간에 30개
  select count(*) into v_recent from public.word_sets s
   where s.created_by = v_code and s.created_at > now() - interval '1 hour';
  if v_recent >= 30 then
    raise exception '잠시 후 다시 시도해 주세요 (1시간에 30개까지).' using hint = 'rate_limit';
  end if;

  for x in select * from jsonb_array_elements(words) loop
    -- {"word","meaning"} 기본, {"en","ko"} / ["apple","사과"] 도 받아 준다
    if jsonb_typeof(x) = 'array' then
      v_word := x->>0; v_meaning := x->>1;
    elsif jsonb_typeof(x) = 'object' then
      v_word := coalesce(x->>'word', x->>'en', x->>'english');
      v_meaning := coalesce(x->>'meaning', x->>'ko', x->>'korean');
    else
      v_word := null; v_meaning := null;
    end if;
    v_word := left(regexp_replace(trim(coalesce(v_word, '')), '\s+', ' ', 'g'), 100);
    v_meaning := left(trim(coalesce(v_meaning, '')), 200);
    if v_word = '' or v_meaning = '' then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    exit when jsonb_array_length(v_words) >= 300;
    v_words := v_words || jsonb_build_object(
      'id', left(replace(gen_random_uuid()::text, '-', ''), 12), 'word', v_word, 'meaning', v_meaning);
  end loop;

  if jsonb_array_length(v_words) = 0 then
    raise exception '저장할 단어가 없습니다. 각 항목에 word 와 meaning 이 모두 있어야 합니다.' using errcode = '22023';
  end if;
  if v_title = '' then
    v_title := extract(month from now() at time zone 'Asia/Seoul')::int || '월 '
            || extract(day from now() at time zone 'Asia/Seoul')::int || '일 단어';
  end if;

  insert into public.word_sets (id, title, words, has_image, created_by)
  values (v_id, v_title, v_words, false, v_code);

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'title', v_title,
    'count', jsonb_array_length(v_words),
    'skipped', v_skipped,
    'url', 'https://aicehub.com/#/set/' || v_id
  );
end $$;

revoke all on function public.api_add_words(text, jsonb, text) from public;
grant execute on function public.api_add_words(text, jsonb, text) to anon, authenticated;

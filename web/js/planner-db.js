// 시간표 플래너의 데이터 계층: Supabase planner_items 테이블. 로그인은 단어 암기장과 같은 세션을 쓴다.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=__V__';

const REFRESH_MS = 30000; // 다른 기기에서 바꾼 내용을 가져오는 간격

// 로그인하지 않았으면 null
export async function openPlannerDb() {
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data } = await sb.auth.getSession();
  if (!data.session) return null;

  const subs = {}; // kind → { next, fail, last, seq }
  const ok = ({ error }) => {
    if (error) throw new Error(error.message);
  };

  async function load(kind) {
    const sub = subs[kind];
    if (!sub) return;
    const seq = ++sub.seq;
    try {
      const res = await sb.from('planner_items').select('id, data').eq('kind', kind).order('id');
      ok(res);
      if (seq !== sub.seq) return; // 더 새로운 요청이 있으면 버린다
      const text = JSON.stringify(res.data);
      if (text === sub.last) return;
      sub.last = text;
      sub.next({ docs: res.data.map((r) => ({ id: r.id, data: () => r.data })) });
    } catch (err) {
      console.warn('플래너 불러오기 실패:', err.message);
      if (sub.last === null) sub.fail(err);
    }
  }
  const loadAll = () => document.visibilityState === 'visible' && Object.keys(subs).forEach(load);
  setInterval(loadAll, REFRESH_MS);
  document.addEventListener('visibilitychange', loadAll);

  return {
    doc(path) {
      const [kind, id] = path.split('/');
      return {
        async set(value) {
          ok(await sb.from('planner_items').upsert({ kind, id, data: value, updated_at: new Date().toISOString() }));
          await load(kind);
        },
        async delete() {
          ok(await sb.from('planner_items').delete().eq('kind', kind).eq('id', id));
          await load(kind);
        },
      };
    },
    collection(kind) {
      return {
        onSnapshot(next, fail) {
          subs[kind] = { next, fail, last: null, seq: 0 };
          load(kind);
        },
      };
    },
  };
}

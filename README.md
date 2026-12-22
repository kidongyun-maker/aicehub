# 📘 단어 암기장

교재·단어장 사진을 올리면 영어 단어와 뜻을 정리해 주고, 4단계로 외우고 시험 보는 웹앱입니다.
화면은 GitHub Pages(정적 사이트)에서, 데이터·로그인·사진·AI 추출은 Supabase(무료)에서 동작합니다. 직접 관리하는 서버는 없습니다.

```
web/                         정적 사이트 (GitHub Pages 배포)
  js/config.js               Supabase 주소/키 설정
  js/ocr.js                  무료 사진 인식 (Tesseract.js) + 단어/뜻 분리
  js/db.js                   데이터 계층 (Supabase)
  js/app.js                  화면
supabase/schema.sql          테이블·권한·채점 함수 (SQL Editor에서 실행)
supabase/functions/extract-words/   (선택) AI 사진 추출 (Claude API 키 보관)
```

## 사용자

| 번호 | 역할 | 할 수 있는 것 |
|---|---|---|
| 9585 | 학생 | 사진 업로드, 학습·시험, 내 성적표 |
| 5238 | 부모 | 사진 업로드, 학습·시험, 학생·부모 성적표(최종 정답률·통과 여부), 단어장 삭제 |

학습 기록과 정답률은 사용자별로 따로 저장됩니다.

## 학습 단계

1. **단어 암기**: 플래시카드를 눌러 뜻 확인, 발음 듣기, "한 번 더"를 누르면 뒤에 다시 나옴
2. **뜻 맞추기**: 5지선다
3. **스펠링 맞추기**: 섞인 알파벳을 순서대로 누르기 (PC는 키보드 입력 가능)
4. **뜻 직접 쓰기**: 영어 단어를 보고 뜻을 한국어로 쓰기. 뜻이 여러 개면 하나만 맞아도 정답 (띄어쓰기·~·괄호, '하다' 차이 무시)
5. **스펠링 직접 쓰기**: 뜻을 보고 영어 단어 쓰기 (대소문자 무시)
6. **최종 테스트**: 뜻·스펠링 문제를 섞어서 출제하고, **80% 이상이면 통과**

단계 잠금은 없어서 원하는 단계부터 하거나 건너뛸 수 있습니다(아직 안 한 첫 단계를 추천 표시). 4·5단계는 "모르겠어요"로 문제를 넘길 수 있고, **🎤 버튼으로 말해서 입력**할 수 있습니다(브라우저 음성 인식, 스펠링은 "A, P, P, L, E"처럼 한 글자씩 불러도 됨).
시험이 끝나면 정답률과 맞은/틀린 단어를 보여 주고, **틀린 것만 다시** 풀 수 있습니다. 채점은 DB 함수(`submit_attempt`)에서 합니다.

### 게임 (단어장 화면 아래 "🎮 게임으로 외우기")

- **🃏 짝 맞추기 타임어택**: 영어 카드와 뜻 카드의 짝을 찾아 없애기. 단어 12개(6쌍씩 두 판), 틀리면 +1초. 걸린 시간으로 최고 기록 도전.
- **🧱 철자 블록 러시**: 60초 동안 뜻을 보고 철자 블록을 순서대로 누르기. 가짜 글자가 섞여 있고, 틀린 글자는 바로 흔들림. 안 틀리고 연속으로 맞히면 콤보 보너스, 어려우면 "패스".
- 끝나면 헷갈린 단어 목록을 보여 줍니다. 최고 기록은 기기(브라우저)에 저장되고 시험 기록에는 들어가지 않습니다 (DB 변경 없음).

> 이미 운영 중인 프로젝트에 4·5단계를 추가할 때는 `supabase/migrations/002_write_steps.sql` 을 SQL Editor에서 한 번 실행합니다.

## Supabase 설정 (최초 1회)

1. [supabase.com](https://supabase.com)에 가입하고 **New project**를 만듭니다. 리전은 Northeast Asia (Seoul)을 고릅니다.
2. **Authentication → Sign In / Providers**에서 **Allow new users to sign up**을 끕니다.
3. **SQL Editor**에 `supabase/schema.sql` 전체를 붙여넣고 **Run**을 누릅니다.
4. **Authentication → Users → Add user → Create new user**에서 두 계정을 만듭니다. 이때 **Auto Confirm User**를 체크합니다.
   - `u9585@example.com` (학생)
   - `u5238@example.com` (부모)
   - 비밀번호는 서로 다르게, 추측하기 어렵게 정합니다. **소스나 설명서에 적지 않습니다.**
5. **Project Settings → API**에서 Project URL과 anon(public) 키를 복사해 `web/js/config.js`에 넣습니다.
6. (선택) AI 추출은 **Edge Functions → Deploy a new function → Via Editor**에서 설정합니다.
   - 이름은 `extract-words`로 하고, `supabase/functions/extract-words/index.ts` 내용을 붙여넣어 배포합니다.
   - **Edge Functions → Secrets**에 `ANTHROPIC_API_KEY`를 추가합니다.
   - `web/js/config.js`의 `AI_EXTRACT_ENABLED`를 `true`로 바꿉니다.

## 사진 인식

- **무료 인식 (기본)**: [Tesseract.js](https://github.com/naptha/tesseract.js) 오픈소스 OCR이 휴대폰 브라우저 안에서 돌아갑니다. 서버와 API 키가 필요 없습니다. 처음 한 번 인식 데이터(약 4.5MB)를 내려받습니다.
  - 인쇄된 단어장, 교재, 화면 캡처(다크 모드 포함)에서 잘 동작합니다. 손글씨는 거의 읽지 못합니다.
  - 그림자·조명 보정, 표 선 제거를 한 뒤 방식을 바꿔 최대 세 번 읽고 결과를 합칩니다.
  - 읽은 결과는 수정 표에 채워집니다. 뜻을 못 읽은 단어는 빨간 칸으로 표시되니 직접 적어 주세요.
- **여러 장 올리기**: 한 번에 최대 10장까지 고를 수 있고, "＋ 사진 추가"로 나중에 더 붙일 수도 있습니다.
  - 새로 올린 사진만 읽어서 표 아래에 이어 붙입니다. 이어 찍은 캡처처럼 겹치는 단어는 하나만 남깁니다.
  - 사진은 `photos/{단어장id}.jpg`, `{단어장id}-2.jpg` … 로 저장됩니다 (DB 변경 없음).
- **스펠링 확인**: 단어 수정 표에서 영어 사전에 없는 단어는 노란 칸과 ⚠️로 표시하고 비슷한 단어를 추천합니다 (예: witn → with). 사진 인식 결과와 직접 입력한 단어 모두 해당합니다.
  - 추천 단어를 누르면 바로 고쳐지고, 이름처럼 사전에 없어도 맞는 단어는 "그대로 둘게요"를 누르면 됩니다.
  - 확인하지 않은 단어가 남아 있으면 저장할 때 한 번 물어봅니다 (저장을 막지는 않음).
  - 단어 목록 `web/data/words.txt`(약 830KB 압축 전송)는 수정 화면에서만 받고, 서버 없이 브라우저에서 비교합니다. 출처: [SCOWL](http://wordlist.aspell.net/)(wordlist-english, MIT) + [word-list](https://github.com/sindresorhus/word-list)(MIT).
- **AI 인식 (선택)**: 위 6번을 설정하면 "✨ AI로 정확하게" 버튼이 생깁니다. Claude가 손글씨나 복잡한 사진도 읽고, 사진에 없는 뜻도 채워 줍니다. 사진 1장에 약 2~5센트가 듭니다.

> 로그인은 학생·부모를 고르고 비밀번호를 입력하는 방식입니다. 번호(9585, 5238)는 계정을 구분하는 이름일 뿐 비밀이 아닙니다.
> 다른 이메일로 가입된 계정은 프로필이 없어서 어떤 데이터에도 접근할 수 없습니다.

## 서진이의 수학 공식

로그인 화면의 "📐 서진이의 수학 공식"(또는 홈의 📐)에서 들어가며, **로그인 없이** 볼 수 있습니다 (`#/math`).

- 중학교 공식 56개를 **학년별**(중1·중2·중3)·**유형별**(9가지, 그림 아이콘)로 보고, 검색할 수 있습니다.
- 공식 상세: 공식, 쉬운 설명, 재미있는 예시와 풀이, 외우는 꿀팁, 유래·역사 이야기, 그림(일부), 같은 유형의 다른 공식.
- 내용은 `web/js/math-data.js` 에 하드코딩되어 있습니다. 수식은 KaTeX(LaTeX 문법)로 그리며, 화면보다 넓은 수식은 자동으로 줄여 한 줄에 맞춥니다.

## 서진이의 뜨거운 겨울 (시간표 플래너)

홈의 "🗓️ 서진이의 뜨거운 겨울"에서 들어갑니다 (`/planner/`). 단어 암기장과 로그인을 함께 쓰며, 로그인하지 않으면 내용이 보이지 않습니다.

- 학원 시간표(매주 요일 또는 날짜 지정, 하루만 빼기), 월 달력, 독서기록(12~2월 10권 책장), 숙제(완료 그래프)
- 파일: `web/planner/index.html`(화면), `web/js/planner.js`(동작), `web/js/planner-db.js`(Supabase 저장)
- 처음 한 번 `supabase/migrations/005_planner.sql` 을 SQL Editor에서 실행해야 합니다.

## 외부 API (AI 연동)

AI에게 **https://aicehub.com/api** 주소를 알려 주고 저장 키와 함께 "이 사진 단어를 저장해 줘"라고 하면, AI가 설명서를 읽고 연동합니다.

- **POST API**: `POST {SUPABASE_URL}/rest/v1/rpc/api_add_words`, 헤더 `apikey`(publishable 키), 본문 `{"code":"저장 키","title":"3과 단어","words":[{"word":"apple","meaning":"사과"}]}` → 새 단어장 링크를 돌려줌. 사용자당 1시간 30개 제한.
  - 처음 한 번 `supabase/migrations/006_api_key.sql` 을 SQL Editor에서 실행하고, `select public.make_api_key('9585');` 로 저장 키를 만듭니다. 키는 그때 한 번만 보입니다.

> 뜻 직접 쓰기에서 '거의 맞은 답 인정'을 쓰려면 `supabase/migrations/004_near_accept.sql` 을 SQL Editor에서 한 번 실행합니다.
- **가져오기 링크**: POST를 못 보내는 채팅 AI용. `https://aicehub.com/#/new?t=제목&w=apple=사과|look after=~을 돌보다` 를 열면 단어가 채워진 편집 화면이 열리고, 확인 후 저장합니다 (로그인 안 돼 있으면 로그인 후 그 화면으로 돌아옴).
- 설명서 파일: `web/api/index.html`, `web/api/openapi.json`(ChatGPT GPTs 액션용), `web/llms.txt`.
- 보안: 저장 키를 아는 사람만 단어장을 추가할 수 있습니다. 키가 새면 다시 만들면 예전 키는 못 쓰게 됩니다. 단어장 추가만 되고, 조회·수정·삭제는 API로 할 수 없습니다.

## 로컬에서 보기

```bash
python3 -m http.server 3000 -d web   # http://localhost:3000
```

## 배포

`main`에 푸시하면 GitHub Actions가 `web/` 폴더를 GitHub Pages에 배포합니다. 저장소의 Settings → Pages → Source는 **GitHub Actions**로 설정되어 있어야 합니다.

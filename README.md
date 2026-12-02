# BXAI Lab 연구 대시보드 — 포트폴리오

GitHub Pages에 그대로 올리는 정적 사이트. 빌드 단계는 없다.

| 경로 | 내용 |
| --- | --- |
| `index.html` · `css/` · `js/` | 소개 페이지 (구조도 · 기술 · 설계 결정 · 릴리스, 체험판으로 가는 링크) |
| `app/` | **체험판** — 실제 프론트(finance-dashboard/frontend)를 `npm run build:demo`로 빌드한 결과. 서버 응답만 브라우저 안의 가상 API로 바꿨다 |
| `assets/` | 소개 페이지의 글꼴 · 아이콘 (SIL OFL, `assets/fonts/README.md`) |

종목 · 시세 · 기록은 모두 가상이다. 체험판 주소는 해시 라우팅이라 `app/#/research/data`처럼 바로 걸 수 있다.

## 체험판 다시 만들기

finance-dashboard의 프론트가 바뀌면:

```
cd finance-dashboard/frontend
npm run build:demo          # dist-demo/에 나온다
```

`dist-demo/`의 내용을 이 레포의 `app/`에 통째로 덮어쓴다.

## 로컬에서 보기

```
py -m http.server 5190 --directory .
```

## GitHub Pages

레포 Settings › Pages › Source를 `main` 브랜치 `/ (root)`로 둔다.

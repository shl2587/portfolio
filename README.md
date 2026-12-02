# BXAI Lab 연구 대시보드 체험판

금융 시계열 연구 대시보드(finance-dashboard)를 서버 없이 브라우저에서 눌러 보는 정적 사이트.
종목 · 시세 · 기록은 모두 브라우저에서 만든 가상 데이터다.

## 구성

| 파일 | 내용 |
| --- | --- |
| `index.html` | 진입점. 차트 라이브러리(lightweight-charts 4.2.0)는 unpkg에서 받는다 |
| `css/app.css` | 실제 프론트와 같은 색 토큰 · 레이아웃 |
| `js/core.js` | 가상 종목 · 시세, 보조지표 계산, 모달 · 토스트 |
| `js/chart.js` | 마켓 차트 |
| `js/research.js` | 학습 · 학습 모듈 · 데이터 · 실행 노드 화면과 가상 엔진 |
| `js/intro.js` | 소개 (구조도 · 기술 · 설계 결정 · 릴리스) |
| `js/app.js` | 사이드 메뉴 · 테마 · 해시 라우팅 (`#chart`, `#runs` …) |

## 로컬에서 보기

```
py -m http.server 5190 --directory .
```

## GitHub Pages

레포 Settings › Pages › Source를 `main` 브랜치 `/ (root)`로 두면 된다. 빌드 단계는 없다.

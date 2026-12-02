# 글꼴 파일

둘 다 **레포에 들어 있습니다.** 빌드가 `/fonts/…`로 내주고, `src/shared/styles/fonts.css`가 그 경로를 봅니다.

| 파일 | 크기 | 쓰는 곳 | 출처 |
| --- | --- | --- | --- |
| `WantedSansStdVariable.woff2` | 82KB | 본문 · 제목 · UI | [wanteddev/wanted-sans](https://github.com/wanteddev/wanted-sans/releases) `WantedSansStd-1.0.3.zip` |
| `D2Coding.woff2` | 1.5MB | 숫자 · 코드 · 로그 (고정폭) | [naver/d2codingfont](https://github.com/naver/d2codingfont/releases) `D2Coding-Ver1.4.0` |

둘 다 **SIL OFL**이라 레포에 넣어 함께 배포해도 됩니다.

## 어떻게 만들었나

- **Wanted Sans** — 릴리스 안 `webfonts/variable/complete/woff2/WantedSansStdVariable.woff2`를 그대로 썼습니다.
  `Std`는 많이 쓰는 한글 2,350자를 담은 판입니다 (전체판은 20MB라 웹으로 내려보내기엔 큽니다)
- **D2Coding** — 릴리스가 `.ttf`(4.1MB)로만 와서 woff2로 바꿨습니다 (1.5MB):

  ```
  pip install fonttools brotli
  python -c "from fontTools.ttLib import TTFont; f=TTFont('D2Coding-Ver1.4.0-20261003.ttf'); f.flavor='woff2'; f.save('D2Coding.woff2')"
  ```

## 올릴 때

새 판으로 바꾸면 **파일 이름을 그대로 두거나** `fonts.css`의 `@font-face`를 함께 고쳐야 합니다.

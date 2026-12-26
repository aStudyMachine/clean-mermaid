# Clean Mermaid

[English](README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md)

Clean Mermaid는 Obsidian의 ` ```mermaid` 코드 블록을 여백과 도구 모음이 있는 카드로 표시합니다. **ELK 레이아웃**, 자동 맞춤, 확대·축소와 이동, 확대 보기, PNG·SVG 내보내기, 테마 설정을 지원합니다.

## Pele 전환 전 Obsidian과 비교

각 비교에는 동일한 Mermaid 소스를 사용했습니다. Clean Mermaid는 기본 **ELK**와 **Clean Light**를 사용합니다. Obsidian 1.14.4는 내장 **Mermaid 11.13.0**을 기본 **Dagre** 레이아웃으로 사용합니다. 그림 속 라벨은 영어입니다. [Obsidian 1.15에서 Pele로 전환했습니다](https://obsidian.md/changelog/2026-11-02-desktop-v1.15.0/).

| Clean Mermaid(ELK) | Obsidian 1.14.4(기본 렌더링) |
| --- | --- |
| <img src="images/compare-approval-flow-en-plugin.png" alt="라벨에 맞춰 마름모를 줄인 Clean Mermaid 입고 승인 흐름" width="360" /> | <img src="images/compare-approval-flow-en-native.png" alt="큰 정사각형 마름모가 되는 Obsidian 기본 입고 승인 흐름" width="360" /> |
| <img src="images/compare-sky-survey-en-plugin.png" alt="직각 연결선과 작은 마름모를 사용하는 Clean Mermaid 하늘 관측 순서도" width="360" /> | <img src="images/compare-sky-survey-en-native.png" alt="곡선 분기와 큰 마름모를 사용하는 Obsidian 기본 하늘 관측 순서도" width="360" /> |

[비교에 사용한 Mermaid 소스](tests/browser/capture-diagrams.ts)

## 주요 기능

- **모든 ` ```mermaid ` 코드 블록을 이 플러그인이 렌더링**(읽기 보기와 라이브 미리보기): 다이어그램을 가운데에 배치하고 편집기 너비에 맞춰 자동 조정하는 테두리 카드에 담아 도구 모음을 표시합니다.
- **기본 레이아웃은 ELK**: 복잡한 순서도를 계층적으로 배치합니다. 전체 또는 개별 다이어그램의 레이아웃을 Dagre 또는 Pele로 바꿀 수 있습니다.
- **Pele(Obsidian 1.15 이상 내장 렌더러)**: 개별 다이어그램 또는 전체 다이어그램에서 선택하면 Obsidian이 직접 그릴 때와 같은 배치가 됩니다. 카드 기능은 그대로이며 테마 색상은 근사하게 대응됩니다.
- **자동 맞춤**: 다이어그램을 창 너비에 맞추고, 세로로 긴 다이어그램이 표시 영역을 지나치게 많이 차지하지 않도록 높이를 제한합니다.
- **확대·축소와 이동**: `Ctrl/Cmd + 스크롤`로 포인터를 중심으로 10%~800% 범위에서 확대하거나 축소합니다. 확대된 다이어그램은 끌어서 이동할 수 있습니다. 일반 스크롤로는 노트를 스크롤합니다.
- **이미지로 표시**: Obsidian 테마나 CSS 스니펫의 영향을 받지 않으며, 화면에 보이는 모양으로 내보낼 수 있습니다.
- **내보내기**: `⋯` 메뉴에서 2× PNG, SVG를 다운로드하거나 이미지와 Mermaid 소스 코드를 복사할 수 있습니다.
- **확대 보기**: 다이어그램을 두 번 클릭하거나 `⤢`를 클릭하면 표시 영역의 너비 92%, 높이 88%인 창이 열립니다. 다이어그램은 창에 맞춰 최대 800%까지 확대됩니다. 창의 가장자리나 모서리를 끌어 크기를 바꿀 수 있습니다. 자동 맞춤을 켜면 창 크기에 맞춰 조정되며, 수동으로 확대·축소하거나 이동하면 자동 맞춤이 꺼집니다. `0` 키나 도구 모음의 버튼으로 다시 켤 수 있고, 창 안을 두 번 클릭하면 닫힙니다. 스크롤과 핀치 확대·축소, 내보내기도 지원합니다.
- **기본 제공 테마 6종**: Clean Light / Clean Dark, Neutral Light / Neutral Dark, GitHub Light / GitHub Dark. Mermaid의 `themeVariables`를 JSON으로 지정해 사용자 지정 테마를 만들 수 있으며 입력값을 검증합니다.
- **라이트·다크 모드 지원**: Obsidian 모양에 맞춰 테마를 바꾸고 다이어그램을 다시 그립니다.
- **표시 언어**: 한국어, 영어, 중국어 간체, 일본어를 지원합니다. ‘자동’을 선택하면 Obsidian의 표시 언어를 따릅니다.
- **다이어그램별 지시문**: `%% cm:theme=... %%`, `%% cm:layout=dagre %%`, `%% cm:plain %%`를 지원합니다.

## 설치

1. [최신 릴리스](https://github.com/aStudyMachine/clean-mermaid/releases/latest)에서 `main.js`, `manifest.json`, `styles.css`를 다운로드합니다.
2. 보관함의 `.obsidian/plugins/clean-mermaid/`에 넣습니다.
3. Obsidian의 **설정 → 커뮤니티 플러그인**에서 **Clean Mermaid**를 켭니다.

소스 빌드, 로컬 개발 및 테스트는 [CONTRIBUTING.md](CONTRIBUTING.md)를 참고하세요.

## 사용 방법

평소처럼 Mermaid 블록을 작성합니다.

````markdown
```mermaid
flowchart TD
  A[시작] --> B{확인}
  B -->|통과| C[배포]
  B -->|실패| D[수정]
```
````

### 조작

| 작업 | 조작 방법 |
| --- | --- |
| 확대·축소 | 카드에서는 `Ctrl/Cmd + 스크롤`, 확대 보기에서는 스크롤 또는 핀치 |
| 이동 | 확대된 다이어그램을 마우스 왼쪽 버튼으로 끌기 |
| 확대 보기로 열기 | 다이어그램을 두 번 클릭하거나 카드의 `⤢` 클릭 |
| 확대 보기 닫기 | `Esc` 키를 누르거나 창 안을 두 번 클릭 |
| 자동 맞춤으로 돌아가기 | `⋯` 메뉴의 ‘배율 초기화’ 또는 카드의 배율 표시를 클릭합니다. 설정에서 두 번 클릭 동작으로 지정할 수도 있습니다 |
| 메뉴 | 카드 오른쪽 위의 `⋯`에서 PNG, SVG, 이미지 복사, 소스 코드 복사, 소스 코드로 표시, 레이아웃, 배율 초기화 선택 |
| 소스 코드로 표시 | 라이브 미리보기에서는 노트의 Mermaid 블록을 바로 편집할 수 있습니다. 커서를 블록 밖으로 옮기면 다이어그램으로 돌아갑니다. 읽기 보기에서는 코드를 선택하거나 복사하고 ‘다이어그램으로 돌아가기’를 누를 수 있습니다 |
| 레이아웃 | 현재 적용된 레이아웃과 적용 근거를 확인합니다. 다이어그램별로 **ELK**, **Dagre**, **Pele**를 지정하거나 ‘지시문 또는 기본 설정 따르기’로 저장된 선택을 해제할 수 있습니다 |

노트에서 Mermaid 블록의 위치를 확인할 수 있는 카드에는 ‘레이아웃’ 메뉴가 표시됩니다. 노트 이름이나 다이어그램 소스를 바꾼 경우 레이아웃을 다시 선택하세요.

렌더링에 실패하면 오류 카드에서 다시 시도하거나 소스 코드를 확인 및 복사할 수 있으며, 지원되는 다이어그램의 레이아웃도 변경할 수 있습니다. 라이브 미리보기에서는 소스 코드를 바로 편집할 수 있습니다.

### 지시문

지시문은 블록 맨 위에 작성합니다. 렌더링된 다이어그램에는 표시되지 않습니다.

````markdown
```mermaid
%% cm:theme=neutral %%
%% cm:layout=dagre %%
flowchart LR
  A --> B
```
````

| 지시문 | 효과 |
| --- | --- |
| `%% cm:theme=<id> %%` | 이 다이어그램에 기본 제공 또는 사용자 지정 테마 적용 |
| `%% cm:layout=elk\|dagre\|pele %%` | 이 다이어그램의 레이아웃 지정 |
| `%% cm:plain %%` | Mermaid 기본 모양으로 표시. 카드와 도구 모음은 표시하지 않음 |

직접 작성한 `%%{init: ...}%%` 지시문이 플러그인 설정보다 우선합니다.

판단 노드(`A{...}`)는 기본적으로 라벨 크기에 맞춘 작은 마름모로 표시됩니다. 기본 모양을 쓰려면 **설정 → 렌더링 → 판단 노드 모양**에서 ‘Mermaid 기본 정사각형’을 선택하세요. `%% cm:plain %%` 블록에는 기본 모양이 적용됩니다. Pele 레이아웃을 사용하는 다이어그램에는 Pele 자체의 마름모가 표시됩니다.

## 설정

| 그룹 | 설정 항목 |
| --- | --- |
| 언어(설정 화면 상단) | 자동(Obsidian 설정 따르기), English, 简体中文, 日本語, 한국어 |
| 모양 | 테마 계열(Clean / Neutral / GitHub), Obsidian 모양 따르기(끄면 라이트·다크용 테마를 각각 선택) |
| 레이아웃 | 기본 레이아웃(ELK·Dagre·Pele), ELK 전용 설정, 자동 맞춤(너비와 높이에 맞춤·원본 크기), 최대 확대 배율, 최대 높이 |
| 조작 | Ctrl/Cmd + 스크롤로 확대·축소, 끌어서 이동, 도구 모음 표시, 두 번 클릭 동작 |
| 렌더링 | Clean Mermaid 렌더링, 이미지로 표시, `%% cm: %%` 지시문, 판단 노드 모양 |
| 내보내기 | PNG 해상도(1×·2×·3×), PNG 배경(테마 배경색·투명) |
| 사용자 지정 테마 | 추가, JSON 편집, 삭제. 잘못된 JSON을 입력하면 마지막으로 유효했던 설정을 유지합니다 |

## 호환성

- Mermaid 블록을 렌더링하는 플러그인은 하나만 켜세요. 다른 렌더러가 감지되면 Clean Mermaid가 한 번 알립니다.
- ELK는 순서도, 상태 다이어그램, 클래스 다이어그램, ER 다이어그램 등 레이아웃을 바꿀 수 있는 유형에 적용됩니다. 시퀀스 다이어그램, 원형 차트, 간트 차트 등은 고유 레이아웃을 사용합니다.
- **Pele는 Obsidian 1.15 이상이 필요합니다.** Pele는 Obsidian 1.15부터 함께 제공되는 렌더러입니다. 이전 버전에서는 레이아웃 메뉴의 Pele 항목이 비활성화되고 설정에 Pele가 표시되지 않습니다(저장된 기본 레이아웃이 Pele이면 변경할 수 있도록 유지됩니다). Pele을 요청하는 다이어그램은 기본 레이아웃으로 대체되며(기본 레이아웃 자체가 Pele이면 ELK), 안내가 한 번 표시됩니다. Pele 다이어그램은 Obsidian에 포함된 Pele을 따르므로 앱 업데이트로 모양이 바뀔 수 있습니다. 테마 색상은 근사하게 대응됩니다.
- 데스크톱 Obsidian 1.14.4 이상을 지원합니다. 내보내기에는 브라우저 다운로드 기능을 사용합니다.
- 렌더러(Mermaid 13)가 포함되어 있어 Obsidian에 내장된 Mermaid 버전에 의존하지 않습니다. `main.js` 크기는 수 MB입니다.
- **다이어그램 레이블.** 레이블은 SVG 텍스트로 그려집니다. 일반적인 인라인 서식과 링크는 사용할 수 있지만, 레이블 안의 표나 `div` 같은 원시 HTML은 일반 텍스트로 표시됩니다. 다이어그램 안의 `$$…$$` 수식은 조판되지 않고 원문 텍스트로 표시됩니다. 노트 본문의 수식에는 영향을 주지 않습니다.
- 플러그인을 끄면 Obsidian의 기본 Mermaid 표시로 돌아갑니다.

## 관련 플러그인

| 플러그인 | 설명 |
| --- | --- |
| [**Sub Page**](https://github.com/aStudyMachine/sub-page) | Obsidian 노트에 계층 구조를 추가하는 플러그인입니다. 사이드바에서 하위 페이지를 탐색하거나 노트 안에 목록 또는 카드로 표시할 수 있습니다. Clean Mermaid와 독립적입니다. [커뮤니티 플러그인 페이지](https://community.obsidian.md/plugins/sub-page) |
| [**HTML Frame**](https://github.com/aStudyMachine/obsidian-html-frame) | 보관함의 HTML 파일을 독립된 카드(iframe)로 삽입해 읽기 보기와 라이브 미리보기에서 렌더링합니다. 콘텐츠에 맞춰 높이를 측정하고 크기를 조절할 수 있는 뷰어로 엽니다. 데스크톱 Obsidian 1.15.0 이상이 필요합니다. Clean Mermaid와 독립적입니다. [커뮤니티 플러그인 페이지](https://community.obsidian.md/plugins/html-frame) |

## 기여

개발 및 검증 절차는 [CONTRIBUTING.md](CONTRIBUTING.md)를 참고하세요. 문제는 [GitHub Issues](https://github.com/aStudyMachine/clean-mermaid/issues)에 Obsidian과 플러그인 버전, 재현 절차, 공유할 수 있는 최소한의 Mermaid 코드와 함께 보고해 주세요.

## 라이선스

[MIT](LICENSE) © Clean Mermaid contributors

포함된 Mermaid와 종속 라이브러리의 라이선스는 [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md)에서 확인할 수 있습니다.

---

English docs: [README.md](README.md) · [CONTRIBUTING.md](CONTRIBUTING.md)

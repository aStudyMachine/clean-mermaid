# Clean Mermaid

[English](README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md)

Clean Mermaid は、Obsidian の ` ```mermaid` コードブロックを、余白とツールバーのあるカードに表示します。**ELK レイアウト**、自動調整、拡大・縮小と移動、拡大表示、PNG・SVG の書き出し、テーマ設定に対応しています。

## Pele 導入前の Obsidian との比較

左右の図は同じ Mermaid ソースを使っています。Clean Mermaid は既定の **ELK** と **Clean Light**、Obsidian 1.14.4 は内蔵の **Mermaid 11.13.0** と既定の **Dagre** を使っています。図の中のラベルは英語です。[Obsidian 1.15 で Pele に切り替わりました](https://obsidian.md/changelog/2026-11-02-desktop-v1.15.0/)。

| Clean Mermaid（ELK） | Obsidian 1.14.4（標準） |
| --- | --- |
| <img src="images/compare-approval-flow-en-plugin.png" alt="ラベルに合わせてひし形を縮めた Clean Mermaid の入庫承認フロー" width="360" /> | <img src="images/compare-approval-flow-en-native.png" alt="大きな正方形のひし形になる Obsidian 標準の入庫承認フロー" width="360" /> |
| <img src="images/compare-sky-survey-en-plugin.png" alt="直角の接続線と小さなひし形を使った Clean Mermaid の空の観測フロー" width="360" /> | <img src="images/compare-sky-survey-en-native.png" alt="曲線の分岐と大きめのひし形を使った Obsidian 標準の空の観測フロー" width="360" /> |

[比較に使った Mermaid ソース](tests/browser/capture-diagrams.ts)

## 主な機能

- **すべての ` ```mermaid ` コードブロックをこのプラグインが描画**（閲覧ビューとライブプレビュー）：図を中央に配置し、エディターの幅に合わせて自動調整する、細い枠線のカードに収め、ツールバーを重ねて表示します。
- **既定で ELK を使用**：複雑なフローチャートを階層的に配置します。すべての図、または図ごとに Dagre または Pele へ切り替えられます。
- **Pele（Obsidian 1.15 以降に内蔵のレンダラー）**：図ごと、またはすべての図で選ぶと、Obsidian 自身が描くのと同じ配置になります。カードの機能はそのまま使え、テーマの色は近似的に対応付けられます。
- **自動調整**：ペインの幅に合わせて図を調整し、縦長の図が表示領域を占めすぎないよう高さを制限します。
- **拡大・縮小と移動**：`Ctrl/Cmd + スクロール`でポインターを中心に 10%〜800% の範囲で拡大・縮小します。拡大した図はドラッグで移動できます。通常のスクロールではノートをスクロールします。
- **画像として表示**：Obsidian のテーマや CSS スニペットによるスタイル変更を防ぎ、表示した図の見た目で書き出せます。
- **エクスポート**：`⋯` メニューから 2× PNG や SVG をダウンロードし、画像や Mermaid のソースコードをコピーできます。
- **拡大表示**：図をダブルクリックするか `⤢` を押すと、表示領域の幅 92%・高さ 88% のウィンドウで開きます。図はウィンドウに合わせて最大 800% まで拡大できます。辺や角をドラッグするとウィンドウのサイズを変えられます。自動調整をオンにすると図がウィンドウに追従し、手動で拡大・縮小や移動をするとオフになります。`0` キーまたはツールバーのボタンで再度オンにでき、ウィンドウ内のダブルクリックで閉じられます。スクロールやピンチによる拡大・縮小と、エクスポートにも対応しています。
- **組み込みテーマ 6 種**：Clean Light / Clean Dark、Neutral Light / Neutral Dark、GitHub Light / GitHub Dark。Mermaid の `themeVariables` を JSON で指定し、入力内容を検証しながらカスタムテーマも作れます。
- **ライト・ダークモード対応**：Obsidian の外観に合わせてテーマを自動で切り替え、図を再描画します。
- **表示言語**：日本語、英語、簡体字中国語、韓国語に対応します。「自動」を選ぶと Obsidian の表示言語に従います。
- **図ごとのディレクティブ**：`%% cm:theme=... %%`、`%% cm:layout=dagre %%`、`%% cm:plain %%` に対応します。

## インストール

1. [最新リリース](https://github.com/aStudyMachine/clean-mermaid/releases/latest)から `main.js`、`manifest.json`、`styles.css` をダウンロードします。
2. 保管庫の `.obsidian/plugins/clean-mermaid/` に配置します。
3. Obsidian の **設定 → コミュニティプラグイン** で **Clean Mermaid** を有効にします。

ソースからのビルド、ローカル開発、テストについては [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。

## 使い方

普段どおり Mermaid ブロックを記述します。

````markdown
```mermaid
flowchart TD
  A[開始] --> B{確認}
  B -->|OK| C[公開]
  B -->|NG| D[修正]
```
````

### 操作

| 操作 | 方法 |
| --- | --- |
| 拡大・縮小 | カード上で `Ctrl/Cmd + スクロール`。拡大表示ではスクロールまたはピンチ |
| 移動 | 拡大した図をマウスの左ボタンでドラッグ |
| 拡大表示で開く | 図をダブルクリック、またはカードの `⤢` をクリック |
| 拡大表示を閉じる | `Esc` キー、またはウィンドウ内をダブルクリック |
| 自動調整に戻す | `⋯` メニューの「倍率をリセット」、またはカードの倍率表示をクリック。設定でダブルクリックに割り当てることもできます |
| メニュー | カード右上の `⋯` から PNG、SVG、画像をコピー、ソースコードをコピー、ソースコードを表示、レイアウト、倍率をリセットを選択 |
| ソースコードを表示 | ライブプレビューでは、ノート内の Mermaid ブロックを編集できます。カーソルをブロックの外に移すと図に戻ります。閲覧ビューではソースを選択・コピーでき、「図に戻る」で表示を戻せます |
| レイアウト | 現在のレイアウトと適用元を確認できます。図ごとに **ELK**、**Dagre**、**Pele** を指定でき、「指示または既定の設定に従う」で保存済みの選択を解除できます |

「レイアウト」は、ノート内の Mermaid ブロックの位置を特定できるカードに表示されます。ノート名や図のソースを変更した場合は、レイアウトを選び直してください。

描画に失敗した場合は、エラーカードから再試行やソースの確認・コピーができ、対応する図ではレイアウトも変更できます。ライブプレビューではソースを直接編集できます。

### ディレクティブ

ブロックの先頭に記述します。ディレクティブは図に表示されません。

````markdown
```mermaid
%% cm:theme=neutral %%
%% cm:layout=dagre %%
flowchart LR
  A --> B
```
````

| ディレクティブ | 効果 |
| --- | --- |
| `%% cm:theme=<id> %%` | この図に組み込みテーマまたはカスタムテーマを指定 |
| `%% cm:layout=elk\|dagre\|pele %%` | この図に使うレイアウトを指定 |
| `%% cm:plain %%` | Mermaid 標準の外観で表示。カードとツールバーは付きません |

独自の `%%{init: ...}%%` がある場合は、プラグインの設定より優先されます。

分岐ノード（`A{...}`）は、既定ではラベルに合わせたコンパクトなひし形です。正方形を傾けた標準形を使うには、**設定 → レンダリング → 分岐ノードの形** から「Mermaid 標準の正方形」を選びます。`%% cm:plain %%` を指定したブロックには標準形が使われます。Pele レイアウトの図には Pele 自身のひし形が使われます。

## 設定

| グループ | 設定項目 |
| --- | --- |
| 言語（設定画面の先頭） | 自動（Obsidian に従う）、English、简体中文、日本語、한국어 |
| 外観 | テーマ系統（Clean / Neutral / GitHub）、Obsidian の外観に従う（オフにするとライト用・ダーク用テーマを個別に選択） |
| レイアウト | 既定のレイアウト（ELK・Dagre・Pele）、ELK 専用設定、自動調整（幅と高さに合わせる・元のサイズ）、最大拡大率、最大の高さ |
| 操作 | Ctrl/Cmd + スクロールで拡大・縮小、ドラッグで移動、ツールバーの表示、ダブルクリックの動作 |
| レンダリング | Clean Mermaid のレンダリング、画像として表示、`%% cm: %%` ディレクティブ、分岐ノードの形 |
| エクスポート | PNG の解像度（1×・2×・3×）、PNG の背景（テーマの背景色・透明） |
| カスタムテーマ | 追加・JSON 編集・削除。不正な JSON を入力した場合は、最後に有効だった設定を使います |

## 互換性

- Mermaid ブロックの描画を担当するプラグインは一つだけ有効にしてください。他のレンダラーを検出した場合は、一度だけ通知します。
- ELK はレイアウトを差し替えられるフローチャート、状態図、クラス図、ER 図などに適用されます。シーケンス図や円グラフ、ガントチャートは各図の標準レイアウトで表示されます。
- **Pele は Obsidian 1.15 以降が必要です。** Pele は Obsidian が 1.15 から同梱を始めたレンダラーです。それ以前のバージョンでは、レイアウトメニューの Pele 項目が無効になり、設定にも Pele は表示されません（保存済みの既定レイアウトが Pele の場合は変更できるよう残ります）。Pele を指定した図は既定のレイアウトで描画されます（既定のレイアウト自体が Pele の場合は ELK）。このとき一度だけ通知します。Pele の図は Obsidian に同梱された Pele に従うため、アプリの更新で見た目が変わることがあります。テーマの色は近似的な対応です。
- デスクトップ版 Obsidian 1.14.4 以降に対応します。書き出しはブラウザーのダウンロード機能を使います。
- 描画エンジン（Mermaid 13）を同梱しているため、Obsidian の内蔵 Mermaid のバージョンに依存しません。`main.js` のサイズは数 MB です。
- **図のラベル。** ラベルは SVG テキストとして描画されます。一般的なインライン書式とリンクは使えますが、ラベル内の表や `div` などの生の HTML は通常のテキストとして表示されます。図の中の `$$…$$` 数式は組版されず、元のテキストのまま表示されます。ノート本文の数式には影響しません。
- プラグインを無効にすると、Obsidian 標準の Mermaid 表示に戻ります。

## 関連プラグイン

| プラグイン | 説明 |
| --- | --- |
| [**Sub Page**](https://github.com/aStudyMachine/sub-page) | Obsidian でノートを階層化するプラグインです。サイドバーで子ページを探したり、ノート内に子ページを一覧やカードで表示したりできます。Clean Mermaid とは独立しています。[コミュニティプラグインのページ](https://community.obsidian.md/plugins/sub-page) |
| [**HTML Frame**](https://github.com/aStudyMachine/obsidian-html-frame) | 保管庫の HTML ファイルを独立したカード（iframe）として埋め込み、閲覧ビューとライブプレビューで表示します。高さは内容に合わせて計測され、サイズ変更できるビューアーで開けます。デスクトップ版 Obsidian 1.15.0 以降が必要です。Clean Mermaid とは独立しています。[コミュニティプラグインのページ](https://community.obsidian.md/plugins/html-frame) |

## 貢献

[CONTRIBUTING.md](CONTRIBUTING.md) に開発方法と確認手順をまとめています。[GitHub Issues](https://github.com/aStudyMachine/clean-mermaid/issues) に報告するときは、Obsidian とプラグインのバージョン、再現手順、共有できる最小限の Mermaid コードを添えてください。

## ライセンス

[MIT](LICENSE) © Clean Mermaid contributors

同梱する Mermaid と依存ライブラリのライセンスは [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md) に記載しています。

---

English docs: [README.md](README.md) · [CONTRIBUTING.md](CONTRIBUTING.md)

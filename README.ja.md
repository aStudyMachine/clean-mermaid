# Clean Mermaid

[English](README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md)

Clean Mermaid は、Obsidian の ` ```mermaid` コードブロックを、余白とツールバーのあるカードに表示します。**ELK レイアウト**、自動調整、拡大・縮小と移動、拡大表示、PNG・SVG の書き出し、テーマ設定に対応しています。

## 主な機能

- **カード表示**：閲覧ビューとライブプレビューで、図を枠付きのカードに収め、中央に配置します。
- **既定で ELK を使用**：複雑なフローチャートを階層的に配置します。すべての図、または図ごとに Dagre へ切り替えられます。
- **自動調整**：ペインの幅に合わせて図を調整し、縦長の図が表示領域を占めすぎないよう高さを制限します。
- **拡大・縮小と移動**：`Ctrl/Cmd + スクロール`でポインターを中心に 10%〜800% の範囲で拡大・縮小します。拡大した図はドラッグで移動できます。通常のスクロールではノートをスクロールします。
- **画像として表示**：Obsidian のテーマや CSS スニペットによるスタイル変更を防ぎ、表示した図の見た目で書き出せます。
- **エクスポート**：`⋯` メニューから 2× PNG や SVG をダウンロードし、画像や Mermaid のソースコードをコピーできます。
- **拡大表示**：図をダブルクリックするか `⤢` を押すと、表示領域の幅 92%・高さ 88% のウィンドウで開きます。図はウィンドウに合わせて最大 800% まで拡大できます。辺や角をドラッグするとウィンドウのサイズを変えられます。自動調整をオンにすると図がウィンドウに追従し、手動で拡大・縮小や移動をするとオフになります。`0` キーまたはツールバーのボタンで再度オンにでき、ウィンドウ内のダブルクリックで閉じられます。スクロールやピンチによる拡大・縮小と、エクスポートにも対応しています。
- **組み込みテーマ 4 種**：Clean Light、Clean Dark、Neutral、GitHub Light。Mermaid の `themeVariables` を JSON で指定し、入力内容を検証しながらカスタムテーマも作れます。
- **ライト・ダークモード対応**：Obsidian の外観に合わせてテーマを自動で切り替え、図を再描画します。
- **表示言語**：日本語、英語、簡体字中国語、韓国語に対応します。「自動」を選ぶと Obsidian の表示言語に従います。
- **図ごとのディレクティブ**：`%% cm:theme=... %%`、`%% cm:layout=dagre %%`、`%% cm:plain %%` に対応します。

## Pele 導入前の Obsidian との比較

左右の図は同じ Mermaid ソースを使っています。Clean Mermaid は既定の **ELK** と **Clean Light**、Obsidian 1.14.4 は内蔵の **Mermaid 11.13.0** と既定の **Dagre** を使っています。図の中のラベルは英語です。[Obsidian 1.15 で Pele に切り替わりました](https://obsidian.md/changelog/2026-11-02-desktop-v1.15.0/)。

### 地図のデジタル化 · グループ間の接続

Clean Mermaid では、取り込みと確認の間に「再スキャン」と「情報の追加」のラベルを配置します。Obsidian 1.14.4 では、両方のラベルが取り込みグループの中にあります。

| Clean Mermaid（ELK） | Obsidian 1.14.4（標準） |
| --- | --- |
| <img src="images/compare-map-digitization-en-plugin.png" alt="取り込みと確認の間に二つの戻り線ラベルがある Clean Mermaid の地図処理フロー" width="360" /> | <img src="images/compare-map-digitization-en-native.png" alt="二つの戻り線ラベルが取り込みグループの中にある Obsidian 標準の地図処理フロー" width="360" /> |

### 温室制御 · 双方向の状態遷移

Clean Mermaid では、計測に入る線と出る線が別々の経路を通ります。Obsidian 1.14.4 では縦方向の間隔が狭く、複数のラベルが計測の近くに集まっています。

| Clean Mermaid（ELK） | Obsidian 1.14.4（標準） |
| --- | --- |
| <img src="images/compare-greenhouse-control-en-plugin.png" alt="双方向の遷移が別々の経路を通る Clean Mermaid の温室制御の状態図" width="360" /> | <img src="images/compare-greenhouse-control-en-native.png" alt="計測の近くに曲線とラベルが集まる Obsidian 標準の温室制御の状態図" width="360" /> |

### 空の観測 · 分岐と再試行

どちらの図も右側に再試行の線を配置します。Clean Mermaid は並行するチェックを直角の線で結び、分岐のひし形をラベルに合わせて小さく描きます。

| Clean Mermaid（ELK） | Obsidian 1.14.4（標準） |
| --- | --- |
| <img src="images/compare-sky-survey-en-plugin.png" alt="直角の接続線と小さなひし形を使った Clean Mermaid の空の観測フロー" width="360" /> | <img src="images/compare-sky-survey-en-native.png" alt="曲線の分岐と大きめのひし形を使った Obsidian 標準の空の観測フロー" width="360" /> |

[比較に使った Mermaid ソース](tests/browser/capture-diagrams.ts)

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
| レイアウト | この図に **ELK** または **Dagre** を指定します。選択はプラグイン設定に保存され、ノートの内容は変わりません。「既定の設定に従う」を選ぶと `cm:layout` の指定または全体設定に戻ります |

「レイアウト」は、ノート内の Mermaid ブロックの位置を特定できるカードに表示されます。ノート名や図のソースを変更した場合は、レイアウトを選び直してください。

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
| `%% cm:layout=elk\|dagre %%` | この図に使うレイアウトエンジンを指定 |
| `%% cm:plain %%` | Mermaid 標準の外観で表示。カードとツールバーは付きません |

独自の `%%{init: ...}%%` がある場合は、プラグインの設定より優先されます。

分岐ノード（`A{...}`）は、既定ではラベルに合わせたコンパクトなひし形です。正方形を傾けた標準形を使うには、**設定 → レンダリング → 分岐ノードの形** から「Mermaid 標準の正方形」を選びます。`%% cm:plain %%` を指定したブロックには標準形が使われます。

## 設定

| グループ | 設定項目 |
| --- | --- |
| 言語（設定画面の先頭） | 自動（Obsidian に従う）、English、简体中文、日本語、한국어 |
| 外観 | ライト・ダークモードのテーマ、Obsidian の外観に従う、固定テーマ |
| レイアウト | ELK・Dagre の選択、ELK のエッジ結合とノード配置、自動調整、最大拡大率、最大の高さ |
| 操作 | Ctrl/Cmd + スクロールで拡大・縮小、ドラッグで移動、ツールバーの表示、ダブルクリックの動作 |
| レンダリング | Clean Mermaid のレンダリング、画像として表示、`%% cm: %%` ディレクティブ、分岐ノードの形 |
| エクスポート | PNG の解像度（1×・2×・3×）、PNG の背景（テーマの背景色・透明） |
| カスタムテーマ | 追加・JSON 編集・削除。不正な JSON を入力した場合は、最後に有効だった設定を使います |

## 互換性

- Mermaid ブロックの描画を担当するプラグインは一つだけ有効にしてください。他のレンダラーを検出した場合は、一度だけ通知します。
- ELK はレイアウトを差し替えられるフローチャート、状態図、クラス図、ER 図などに適用されます。シーケンス図や円グラフ、ガントチャートは各図の標準レイアウトで表示されます。
- デスクトップ版 Obsidian 1.14.4 以降に対応します。書き出しはブラウザーのダウンロード機能を使います。
- 描画エンジンを同梱しているため、Obsidian の内蔵 Mermaid のバージョンに依存しません。`main.js` のサイズは数 MB です。
- プラグインを無効にすると、Obsidian 標準の Mermaid 表示に戻ります。

## 関連プラグイン

[**Sub Page**](https://github.com/aStudyMachine/sub-page) は、Obsidian でノートを階層化する別のプラグインです。サイドバーで子ページを探したり、ノート内に子ページを一覧やカードで表示したりできます。[コミュニティプラグインのページ](https://community.obsidian.md/plugins/sub-page)

## 問題の報告と開発への参加

[GitHub Issues](https://github.com/aStudyMachine/clean-mermaid/issues) に、Obsidian とプラグインのバージョン、再現手順、共有できる最小限の Mermaid コードを添えてください。開発方法と確認手順は [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。

## ライセンス

[MIT](LICENSE) © Clean Mermaid contributors

同梱する Mermaid と依存ライブラリのライセンスは [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md) に記載しています。

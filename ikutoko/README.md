# いくとこ

行き先を登録して、ワンタップで Google マップの経路を開く PWA（自分専用・ビルド不要）。
登録データは端末の localStorage だけに保存し、サーバーには送らない。

- `logic.js`：画面に依存しない処理。テストは `node --test ikutoko/logic.test.mjs`
- `index.html`：画面

## データ構造

```mermaid
erDiagram
  categories ||--o{ places : "分類する"
  travel_modes ||--o{ places : "標準の移動手段"
  categories {
    string id PK
    string name
  }
  travel_modes {
    string id PK
    string name
  }
  places {
    string id PK "UUID"
    string categoryId FK
    string travelModeId FK
    string name "必須"
    string address "住所・店名"
    string url "Google マップのリンク"
    number latitude "経度と両方そろうか、両方 null"
    number longitude
    string memo
    boolean isFavorite
    number createdAt
    number updatedAt
    number lastOpenedAt "最近使った順に使う"
  }
```

- **第3正規形**：`places` の各項目は `id` だけで決まる。種類や移動手段の名前はマスタだけが持つので、名前を変えても場所のデータは直さなくてよい。
- **計算できるものは保存しない**：経路の URL や行き先は、開くときに `address`・`latitude`・`longitude`・`url`・`name` から作る。
- **置き場所**：`places` は localStorage の `ikutoko:places`、マスタは全員共通で変わらないため `logic.js` の定数。画面の好み（並び順・移動手段の初期値など）は `ikutoko:prefs`。
- **整合性**：localStorage には制約が無いため、`cleanPlaces()` が読み込み時に主キーの重複・外部キー・緯度経度の組・リンクの種類を確かめる。マスタに無い種類は「その他」、移動手段は「車」になる。

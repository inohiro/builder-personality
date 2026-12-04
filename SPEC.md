# AWS Builder Personality Test — 実装仕様

画面・サーバー間の詳細な契約は [API_CONTRACT.md](API_CONTRACT.md) を参照。差異がある場合は API_CONTRACT.md を優先する。

## 目的

re:Invent の参加者が、AWS 関連サービスの二択に 10 問答えると、自分の「Builder タイプ」と選択履歴を見られる、気軽な診断アプリを作る。審査員がスマートフォンで即座に遊べ、結果を会話のきっかけにできることを優先する。診断は娯楽であり、技術的な優劣や性格を科学的に判定するものではない。

ログイン、データベース、投票集計は不要。10 問後に選んだサービス名をサーバーへ送信し、AI が組み合わせを解釈する。AI が利用できない場合はルールベースの結果を表示する。回答は保存しない。

## 体験

会場向けに UI は英語を基本とする。短く親しみやすい言葉を使う。

1. **開始画面**: タイトル、説明文（例: “10 choices. One builder personality.”）、`Start` ボタン。診断が遊びであることを小さく明記する。
2. **質問画面**: 質問文、二つの選択肢、進捗（例: `3 / 10`）を表示する。選択肢にはサービス名、短い説明、アイコンがあればアイコンを表示。タップすると次の問題へ進む。比較は好みを尋ねるもので、互換性や優劣を主張しない。`Back` で前の回答を変更できる。
3. **結果画面**: タイプ名、短い説明、選んだ 10 個のサービスの一覧を表示。`Play again` で新しい 10 問を開始。診断が遊びであることを明記する。

スマートフォンを最優先とし、デスクトップでも見やすくする。タップ領域、文字のコントラスト、キーボード操作に配慮。`prefers-reduced-motion` に対応し、アニメーションなしでも使えるようにする。各サービスの正式名称が分かるテキストを常に表示する。

## 質問データと診断

### 質問の選択

- 質問候補を最低 30 問、時間が許せば 50 問以上用意する。カテゴリは Compute、Containers、Database、Storage、Integration、AI/ML、Developer Tools、Observability、Security などに分散する。
- 新しい診断の開始時に候補から 10 問をランダムに重複なく選択し、その診断中は順序と選択肢の左右を固定する。可能ならカテゴリも分散するが、10 問の確保を優先。
- 問いは「特定の目的を実現するならどちらが好み？」または「どちらを使ってみたい？」という形式にする。共存するサービスも多いため、置き換え可能という誤解を与えない。
- 正式な AWS サービス名を使い、終了済み・提供状況の不確かなサービスを避ける。Terraform など AWS 以外の選択肢は含めない。
- 選択肢が分からなくても名前や説明で直感的に選べることを重視。例: Lambda vs ECS、ECS vs EKS、DynamoDB vs Aurora、SQS vs EventBridge、S3 vs EFS、Bedrock vs SageMaker AI。これらは用途が完全に同じという意味ではない。

### データ形式

`data/questions.json` は次の形式の JSON 配列とする。キー名は全担当者で共有する契約であり、変更する場合は他担当者と調整する。

```json
[
  {
    "id": "compute-lambda-ecs",
    "category": "Compute",
    "prompt": "How would you rather run your next app?",
    "options": [
      {
        "id": "lambda",
        "name": "AWS Lambda",
        "description": "Focus on code and let AWS handle the servers.",
        "icon": "/icons/lambda.svg",
        "trait": "serverless"
      },
      {
        "id": "ecs",
        "name": "Amazon ECS",
        "description": "Package your app in containers and orchestrate it.",
        "icon": "/icons/ecs.svg",
        "trait": "architect"
      }
    ]
  }
]
```

- `id` は質問ごとに一意、`options` は必ず 2 件、選択肢 `id` はその質問内で一意。
- `icon` は任意。パスは `/icons/` 以下で統一し、存在しない場合もサービス名を表示して続行する。候補と実際のファイル名は [ICON_CATALOG.md](ICON_CATALOG.md) を参照する。選定したサービス単位の SVG は `public/icons/` に配置済み。
- `trait` は `serverless`、`architect`、`data`、`explorer` のいずれか 1 つ。選択はあくまで遊びとしての傾向付けで、サービスの能力を限定するものではない。

### スコア

各回答で選んだ選択肢の `trait` に 1 点を加える。10 問終了後に最多得点のタイプを表示する。同点なら `serverless` → `architect` → `data` → `explorer` の順で決める。結果説明は定型文を使用する。

| trait | タイプ名 | 結果説明 |
| --- | --- | --- |
| serverless | The Serverless Explorer | You love shipping ideas while AWS handles more of the infrastructure. |
| architect | The Architecture Artisan | You enjoy shaping systems and choosing the right building blocks. |
| data | The Data Whisperer | You like turning data into useful insights and resilient applications. |
| explorer | The Curious Experimenter | You’re drawn to new tools, ideas, and unexpected possibilities. |

結果は回答に使った 10 問のデータから計算し、戻って回答を変えたときも再計算する。重複加算しない。ランキングは任意。

この方式は AI 利用不可時のフォールバック。画面は 10 件の選択サービス名を `POST /api/diagnosis` に送り、成功時は返された診断文を表示する。API 契約は API_CONTRACT.md を参照。

### Bedrock による診断文生成

- 軽量モデルとして Amazon Nova Micro を使用する。リージョンは `us-west-2`、推論プロファイル ID は `us.amazon.nova-micro-v1:0`。この環境ではモデル ID `amazon.nova-micro-v1:0` の直接呼び出しは利用できず、推論プロファイルを使用する。
- Amazon Bedrock Runtime の Converse API に選択されたサービス名を渡し、英語で短い遊び心のある builder 像を生成する。サービスの組み合わせに触れ、実際の性格や技術力を断定しない。成功時は既存の契約に従い `{"description":"..."}` を返す。
- バックエンドで Bedrock 連携を実装済み。呼び出し失敗時や不正な出力の場合は既存のルールベース診断にフォールバックする。画面側のタイムアウトは 8 秒、サーバー側の推論タイムアウトは 6 秒。
- 2026-12-03 に IAM ユーザー `inohiro_general` から上記推論プロファイルで Converse API の呼び出しと文章生成を確認済み。同ユーザーには Nova Micro に限定した `bedrock:InvokeModel` のインラインポリシー `BuilderPersonalityBedrockNovaMicro` を設定済み。米国内のクロスリージョン推論に対応する。
- デプロイ先で Bedrock を呼ぶには、Web Function の実行ロールにも推論プロファイルと対象モデルへの `bedrock:InvokeModel` 権限を別途付与する。実行ロールでの動作は未確認。認証情報をアプリやデプロイパッケージに含めない。

## 実装とファイル契約

- Node.js 24、Express。ブラウザ側は素の HTML/CSS/JavaScript を基本とし、ビルド工程を増やさない。
- `server.js`: Express の起動、静的ファイル配信、質問 API。`public/`: UI。`data/questions.json`: 質問データ。
- `GET /api/questions` は質問候補を返し、`POST /api/diagnosis` は選択された 10 個のサービス名を受け取る。診断 API が失敗した場合、画面はルールベースの結果にフォールバックする。詳細は API_CONTRACT.md を参照。バックエンドは回答を保存しない。
- `GET /health`: `{"status":"ok"}` を返す。`GET /` は UI を返す。
- ローカル起動は `npm install` → `npm start`。`AWS_LAMBDA_HTTP_ENDPOINT` が設定されている場合はその `host:port` で待ち受ける。未設定時は `127.0.0.1:3000`。Web Functions 上で通常の HTTP サーバーとして起動し、Lambda イベント用のアダプターは不要。
- API 読み込みが失敗した場合、画面にエラーメッセージと再試行ボタンを表示する。リロード後の途中回答の復元は必須ではない。
- AWS 認証情報のファイル `.envrc`、`.envrc~`、`.mfa.env` は既存の秘密情報として扱う。読み取り・表示・編集・コミット・デプロイパッケージへの同梱をしない。`.gitignore` でこれらと `node_modules/` を除外する。デプロイする場合は必要なアプリファイルだけを別ディレクトリにコピーして渡す。

## 3 エージェントの分担

並列着手前にこの仕様を共有し、ファイルの担当を固定する。質問 API、JSON 形式、trait 名、待ち受け方式は上記を正とする。

1. **画面担当** — `public/index.html`、`public/style.css`、`public/app.js`。API から質問を取得し、開始・10 問・戻る・結果・再挑戦を実装。質問データが未完成でもモックで開発可能。アイコンがなくても動作させる。
2. **バックエンド担当** — `server.js`、`package.json`、`.gitignore`、`README.md`。Express、静的配信、質問 API、health、ローカルと Lambda Web Functions 両方の待ち受け。データファイルは編集しない。README に起動・検証・デプロイ手順と秘密情報を含めないパッケージング手順を書く。
3. **データ担当** — `data/questions.json`。形式に従い最低 30 問を作成。分野を分散し、選択肢の説明と trait を設定。JSON と ID の一意性を検証。UI やサーバーのファイルは編集しない。

統合担当は、各成果物を結合し、画面から 10 問完了までの一連の動作を確認する。デプロイはアカウントの権限や費用が発生するため、実行前に実際の環境と必要権限を確認する。現在 `lambda:ListWebFunctions` は権限不足と確認済みで、作成権限は未確認。

## 完了条件

- `npm start` で起動し、`/health`、`/api/questions`、`/` が利用できる。
- 10 問に回答すると必ず結果と 10 件の選択履歴が表示される。戻る・回答変更・再挑戦が動く。同点時も決定的に結果が出る。
- 問題は同一セッション内で重複せず、画面サイズに応じて読める。アイコンが見つからなくても選択肢が使える。
- 失敗時に利用者が再試行でき、秘密情報が Git やデプロイ用ディレクトリに含まれない。
- スマートフォン幅とデスクトップ幅で確認し、10 問完了までブラウザで通す。Web Functions へのデプロイは権限がある場合に別途確認する。

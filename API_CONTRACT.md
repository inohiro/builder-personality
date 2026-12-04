# API contract — AWS Builder Personality Test

画面担当とサーバー担当は、この契約を共有して並行開発する。すべて同一オリジン、UTF-8、JSON。認証は不要。

## GET /api/questions

質問候補をすべて返す。サーバーはシャッフルしない。画面は応答から 10 問を重複なく選び、診断中は出題順を固定する。

成功時: `200 OK`, `Content-Type: application/json`、レスポンス本体はオブジェクトではなく配列。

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

実際の応答は最低 10 問を含む。全質問の `id` は一意、各質問の `options` は必ず 2 件で、その中の `id` は一意。`category`、`prompt`、`name`、`description` は空でない文字列。`icon` は任意の `/icons/` 以下のパスで、欠落または読み込み失敗時は画面がテキスト表示にフォールバックする。`trait` は `serverless`、`architect`、`data`、`explorer` のいずれか。

サーバー内部でデータを読み込めない場合: `500 Internal Server Error`, `Content-Type: application/json`, 本文 `{"error":"questions_unavailable"}`。画面は通信失敗、HTTP エラー、JSON 不正、10 問未満のいずれでも、エラー表示と再試行手段を提供する。

## GET /health

成功時: `200 OK`, `Content-Type: application/json`, 本文 `{"status":"ok"}`。プロセスの稼働確認用で、外部サービスの利用可能性は示さない。

## GET / と静的ファイル

`GET /` は画面の HTML を返す。`/icons/<filename>` を含む `public/` 以下は静的ファイルとして配信する。静的ファイルが見つからなければ通常の HTTP 404 とする。

## POST /api/diagnosis

10 問に回答したら、選択したサービス名を回答順に送信する。同じサービスが複数問に登場し選ばれた場合は重複も含める。`Content-Type: application/json`。

```json
{"services":["AWS Lambda","Amazon ECS","Amazon DynamoDB","Amazon S3","Amazon EventBridge","Amazon SQS","Amazon Bedrock","Amazon CloudWatch","AWS CloudFormation","Amazon API Gateway"]}
```

AI 推論が成功した場合は `200 OK` と `{"description":"You are a curious serverless builder who loves connecting ideas."}` を返す。`description` は空でない英語の短い文字列。サーバーは選択されたサービス名を Amazon Bedrock の Nova Micro に渡し、一言で表現するよう求める。

サービス名 10 個の配列であることと、各項目が質問データ内にある名前であることを検証する。無効なリクエストは `400 Bad Request` と `{"error":"invalid_services"}` を返す。Bedrock の呼び出し失敗、タイムアウト、空の応答時は `503 Service Unavailable` と `{"error":"diagnosis_unavailable"}` を返す。サーバーは回答を保存しない。

画面は 10 問終了後にこの API を呼び、待機中と分かる表示をする。200 の `description` を受け取れば表示し、503、その他エラー、不正なレスポンス、または 8 秒のタイムアウト時にはローカルのルールベース診断を表示する。結果画面には選択履歴も表示する。生成された文章は HTML として解釈せずテキストとして表示する。

## 担当境界

- 画面: `public/index.html`, `public/style.css`, `public/app.js`。上記 API とレスポンス形式を使用。
- サーバー: `server.js`, `package.json`, `.gitignore`, `README.md`。`data/questions.json` を配列として返し、静的ファイルを配信。
- データ: `data/questions.json`。上記レスポンスの配列と同じ形式で保存。
- アイコン: `public/icons/` に配置されたサービスアイコンを参照。[ICON_CATALOG.md](ICON_CATALOG.md) にパスと元ファイルの対応を記載する。

既存の `.envrc`、`.envrc~`、`.mfa.env` は認証情報のため、参照・表示・コミット・デプロイ対象への同梱をしない。

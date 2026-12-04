# Lambda Web Functions デプロイ

完成したアプリを Node.js 24 の HTTP サーバーとしてデプロイする。アダプターや通常の Lambda Function URL は不要。`deploy-web.sh` は `server.js`、`package*.json`、`data/questions.json`、画面の HTML/CSS/JS と SVG アイコンだけを一時ディレクトリにコピーし、依存関係をインストールしてからアップロードする。新しいランタイム用ファイルを追加した場合はスクリプトのコピー対象も更新する。

## 事前確認

1. Node.js 24 と `npm`、`aws lambda-web` 対応の AWS CLI v2 を用意する。`aws --version` と `aws lambda-web help` で確認する。現在の環境では AWS CLI 2.43.1 でコマンドを確認済み。
2. 普段使う方法で AWS 認証情報を有効にし、以下でデプロイ先アカウントを確認する。SSO の期限切れなら該当プロファイルで `aws sso login` する。`.envrc` などの秘密ファイルはパッケージに含めない。

   ```sh
   aws sts get-caller-identity
   ```

3. AWS 権限: Web Functions の作成・取得・リビジョン管理、`iam:PassRole`、デプロイ用 S3 バケットの一覧・オブジェクトの読み書きが必要。自動作成を使う場合は IAM ロールとバージョニング有効な S3 バケットの作成・設定権限も必要。詳しくは [AWS の前提条件](https://docs.aws.amazon.com/lambda/latest/dg/web-functions-create.html) を参照。`lambda:ListWebFunctions` の拒否と作成権限の有無は別問題。
4. 実行リージョンを確認する。以下はオレゴン `us-west-2` の例。東京は `ap-northeast-1`。AWS の[対応リージョン](https://aws.amazon.com/blogs/aws/announcing-aws-lambda-web-functions-for-fast-consistent-web-app-performance-anywhere/)も確認する。

## デプロイ

リポジトリのルートで実行する。`WEB_FUNCTION_NAME` はアカウント内で衝突しない名前に変更可能。同名の既存 Web Function がある場合は新しいリビジョンをデプロイするため、意図した対象か確認する。

```sh
export AWS_REGION=us-west-2
export WEB_FUNCTION_NAME=builder-personality
bash deploy-web.sh
```

初回は Web Function、`dev` エンドポイント、必要に応じて S3 バケットと IAM ロールを作成する。出力される HTTPS URL を控える。既定の `ApplicationManaged` はアプリ側の認証であり、このアプリには認証がないので URL を知っていれば誰でもアクセスできる。リクエストや実行、S3、ログ等に料金が発生しうる。再実行すると新リビジョンが作られ、既定の `dev` エンドポイントは有効化後に自動で切り替わる。

本スクリプトは現在の Express の純粋な JavaScript 依存関係を前提とする。将来ネイティブ依存を追加する場合は Linux/arm64 向けにビルドする。サーバーは `AWS_LAMBDA_HTTP_ENDPOINT` の host:port で待ち受ける必要がある。CLI が依存関係を自動インストールしないため、ステージング時の `npm ci` を省かない。

## 動作確認

出力された URL を設定して確認する。`Active` でもアプリの起動に失敗している場合があるので、実際に HTTP で確認する。

```sh
URL='https://ここに出力されたURL'
curl -fsS "$URL/health"  # {"status":"ok"}
curl -fsS "$URL/api/questions" | node -e 'let s=""; process.stdin.on("data", c => s+=c).on("end", () => console.log("questions:", JSON.parse(s).length))'
curl -fsS -o /dev/null -w 'HTTP %{http_code}\n' "$URL/"
```

スマートフォンでも URL を開き、10 問の回答から結果表示まで確認する。現仕様では診断 API は 503 を返し、画面はルールベースの結果にフォールバックする。

エンドポイントとログの確認:

```sh
aws lambda-web get-web-function-endpoint --function-name "$WEB_FUNCTION_NAME" --endpoint-name dev --region "$AWS_REGION"
aws logs tail "/aws/lambda/web/$WEB_FUNCTION_NAME" --since 10m --follow --region "$AWS_REGION"
```

認証エラーなら `aws sts get-caller-identity`、権限エラーなら表示された拒否アクションとアカウントを確認する。実行時に 5xx ならログ、依存関係、待ち受けアドレスを確認する。

## 後片付け

不要になった Web Function とそのエンドポイント・リビジョンを削除する場合:

```sh
aws lambda-web delete-web-function --function-name "$WEB_FUNCTION_NAME" --region "$AWS_REGION"
```

この操作では S3 のデプロイパッケージ（過去のバージョンを含む）、IAM ロール、CloudWatch Logs は削除されない。S3 バケットは他の Web Function と共有される場合があるので、利用状況を確認してから個別に片付ける。[AWS の削除手順](https://docs.aws.amazon.com/lambda/latest/dg/web-functions-create.html)も参照。

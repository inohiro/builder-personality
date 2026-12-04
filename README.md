# AWS Builder Personality Test

## Local development

Use Node.js 24 or newer. Install and start the app:

```sh
npm install
npm start
```

Open http://127.0.0.1:3000. The server uses the host and port from `AWS_LAMBDA_HTTP_ENDPOINT` when present; otherwise it listens locally at `127.0.0.1:3000`.

`GET /health` reports process health. `GET /api/questions` returns the question bank. `POST /api/diagnosis` validates 10 selected service names and uses Amazon Bedrock Nova Micro in `us-west-2` to generate a short result. It needs `bedrock:InvokeModel` permission for the inference profile and its underlying models; local development uses the normal AWS credential chain. If inference fails or times out, the API returns 503 and the browser displays its local fallback result. See [API_CONTRACT.md](API_CONTRACT.md) for the contract.

## Lambda Web Functions

Deploy only a staged copy containing app files. Do not include `.envrc`, `.envrc~`, `.mfa.env`, `tmp/`, or other credentials. Verify the selected AWS account, Region, permissions, and costs before deploying. In particular, Web Function listing and creation use different permissions from Lambda Event Functions; creation also needs other permissions as described in AWS documentation.

```sh
stage_dir="$(mktemp -d)"
cp package.json server.js "$stage_dir/"
cp -R public data "$stage_dir/"
if [ -f package-lock.json ]; then cp package-lock.json "$stage_dir/"; fi
aws lambda-web deploy --name builder-personality --code "$stage_dir" --region us-west-2
```

The command creates AWS resources and is not run automatically. AWS credentials should be provided through the normal AWS CLI credential chain, never bundled into application files. Test locally before deploying.

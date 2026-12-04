import express from 'express';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

const root = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const questionsFile = path.join(root, 'data', 'questions.json');
const bedrock = new BedrockRuntimeClient({ region: 'us-west-2', maxAttempts: 1 });

async function generateDiagnosis(services) {
  const response = await bedrock.send(new ConverseCommand({
    modelId: 'us.amazon.nova-micro-v1:0',
    system: [{ text: [
      'You write playful results for an AWS builder quiz.',
      'Write one or two short, friendly English sentences beginning with "You are".',
      'Connect the result to the selected services or building styles they suggest.',
      'Do not claim to know the person’s real personality, skills, or experience.',
      'Output only the result text.',
    ].join(' ') }],
    messages: [{ role: 'user', content: [{
      text: `Selected AWS services:\n${services.map(name => `- ${name}`).join('\n')}`,
    }] }],
    inferenceConfig: { maxTokens: 100, temperature: 0.7 },
  }), { abortSignal: AbortSignal.timeout(6000) });
  const description = response.output?.message?.content?.map(block => block.text ?? '').join('').trim();
  if (!description) throw new Error('Empty Bedrock response');
  return description;
}

async function loadQuestions() {
  const questions = JSON.parse(await readFile(questionsFile, 'utf8'));
  if (!Array.isArray(questions)) throw new Error('Invalid question data');
  return questions;
}

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.get('/api/questions', async (_req, res) => {
  try {
    res.json(await loadQuestions());
  } catch {
    res.status(500).json({ error: 'questions_unavailable' });
  }
});

app.post('/api/diagnosis', express.json({ limit: '16kb' }), async (req, res) => {
  const services = req.body?.services;
  if (!Array.isArray(services) || services.length !== 10 ||
      !services.every((name) => typeof name === 'string' && name.length > 0)) {
    return res.status(400).json({ error: 'invalid_services' });
  }
  try {
    const questions = await loadQuestions();
    const names = new Set(questions.flatMap((question) =>
      (Array.isArray(question.options) ? question.options : []).map((option) => option.name)
    ));
    if (!services.every((name) => names.has(name))) {
      return res.status(400).json({ error: 'invalid_services' });
    }
  } catch {
    return res.status(500).json({ error: 'questions_unavailable' });
  }
  try {
    const description = await generateDiagnosis(services);
    return res.json({ description });
  } catch (error) {
    console.error('Bedrock diagnosis failed:', error.name);
    return res.status(503).json({ error: 'diagnosis_unavailable' });
  }
});

app.use('/api/diagnosis', (err, _req, res, next) => {
  if (err && (err.type === 'entity.parse.failed' || err.type === 'entity.too.large')) {
    return res.status(400).json({ error: 'invalid_services' });
  }
  return next(err);
});

app.use(express.static(path.join(root, 'public')));

const endpoint = process.env.AWS_LAMBDA_HTTP_ENDPOINT || '127.0.0.1:3000';
const separator = endpoint.lastIndexOf(':');
if (separator < 1) throw new Error('Invalid AWS_LAMBDA_HTTP_ENDPOINT');
const host = endpoint.slice(0, separator).replace(/^\[|\]$/g, '');
const port = Number(endpoint.slice(separator + 1));
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid HTTP port');
app.listen(port, host, () => console.log(`Listening on ${host}:${port}`));

import fs from 'node:fs';

export interface BotConfig {
  discordToken: string;
  modelEndpoint: string;
  modelName: string;
  modelApiKey?: string;
  modelTimeoutMs: number;
  imageEndpoint?: string;
  imageModel?: string;
  imageApiKey?: string;
  imageTimeoutMs: number;
  imageDefaultSize: string;
  imageSteps: number;
  imageCfgScale: number;
  imageSamplerName: string;
  imageNegativePrompt?: string;
  maxHistoryTurns: number;
  maxResponseChars: number;
  systemPrompt: string;
}

const DEFAULT_MODEL_ENDPOINT = 'http://localhost:11434/api/chat';
const DEFAULT_MODEL_NAME = 'gpt-oss:20b';
const DEFAULT_MODEL_TIMEOUT_MS = 120_000;
const DEFAULT_IMAGE_TIMEOUT_MS = 120_000;
const DEFAULT_IMAGE_SIZE = '1024x1024';
const DEFAULT_IMAGE_STEPS = 25;
const DEFAULT_IMAGE_CFG_SCALE = 6.5;
const DEFAULT_IMAGE_SAMPLER_NAME = 'DPM++ 2M Karras';
const DEFAULT_MAX_HISTORY_TURNS = 8;
const DEFAULT_MAX_RESPONSE_CHARS = 8_000;
const ENV_ASSIGNMENT_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*\s*=/;

function readRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} は必須ですが設定されていません。`);
  }
  return value;
}

function readOptionalEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : undefined;
}

function readPositiveIntEnv(name: string, fallback: number): number {
  const value = process.env[name]?.trim();
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} は正の整数である必要があります。受け取った値: "${value}"。`);
  }
  return parsed;
}

function readPositiveNumberEnv(name: string, fallback: number): number {
  const value = process.env[name]?.trim();
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} は 0 より大きい数値である必要があります。受け取った値: "${value}"。`);
  }
  return parsed;
}

function readStringEnv(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : fallback;
}

function normalizePromptText(value: string): string {
  return value.replace(/\\n/g, '\n').trim();
}

function readMultilineSystemPromptFromDotenvFile(envFilePath = '.env'): string | undefined {
  let content = '';
  try {
    content = fs.readFileSync(envFilePath, 'utf8');
  } catch {
    return undefined;
  }

  const lines = content.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const match = line.match(/^\s*SYSTEM_PROMPT\s*=\s*(.*)$/);
    if (!match) {
      continue;
    }

    const collectedLines = [match[1]];
    let hasContinuationContent = false;

    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      const candidate = lines[cursor];
      if (ENV_ASSIGNMENT_PATTERN.test(candidate.trim())) {
        break;
      }
      collectedLines.push(candidate);
      if (candidate.trim().length > 0) {
        hasContinuationContent = true;
      }
    }

    if (!hasContinuationContent) {
      return undefined;
    }

    const merged = normalizePromptText(collectedLines.join('\n'));
    return merged.length > 0 ? merged : undefined;
  }

  return undefined;
}

function readSystemPrompt(): string {
  const rawPrompt = readRequiredEnv('SYSTEM_PROMPT');
  const normalizedPrompt = normalizePromptText(rawPrompt);
  const multilinePrompt = readMultilineSystemPromptFromDotenvFile();

  return multilinePrompt ?? normalizedPrompt;
}

export function loadConfig(): BotConfig {
  const imageEndpoint = readOptionalEnv('IMAGE_ENDPOINT');
  const imageModel = readOptionalEnv('IMAGE_MODEL');
  const imageDefaultSize = readStringEnv('IMAGE_DEFAULT_SIZE', DEFAULT_IMAGE_SIZE);
  const imageSteps = readPositiveIntEnv('IMAGE_STEPS', DEFAULT_IMAGE_STEPS);
  const imageCfgScale = readPositiveNumberEnv('IMAGE_CFG_SCALE', DEFAULT_IMAGE_CFG_SCALE);
  const imageSamplerName = readStringEnv('IMAGE_SAMPLER_NAME', DEFAULT_IMAGE_SAMPLER_NAME);

  if (!imageEndpoint && imageModel) {
    throw new Error('IMAGE_MODEL を指定する場合は IMAGE_ENDPOINT も設定してください。');
  }

  if (!/^\d+x\d+$/.test(imageDefaultSize)) {
    throw new Error(`IMAGE_DEFAULT_SIZE は 幅x高さ 形式で指定してください。受け取った値: "${imageDefaultSize}"。`);
  }

  return {
    discordToken: readRequiredEnv('DISCORD_TOKEN'),
    modelEndpoint: readStringEnv('MODEL_ENDPOINT', DEFAULT_MODEL_ENDPOINT),
    modelName: readStringEnv('MODEL_NAME', DEFAULT_MODEL_NAME),
    modelApiKey: readOptionalEnv('MODEL_API_KEY'),
    modelTimeoutMs: readPositiveIntEnv('MODEL_TIMEOUT_MS', DEFAULT_MODEL_TIMEOUT_MS),
    imageEndpoint,
    imageModel,
    imageApiKey: readOptionalEnv('IMAGE_API_KEY'),
    imageTimeoutMs: readPositiveIntEnv('IMAGE_TIMEOUT_MS', DEFAULT_IMAGE_TIMEOUT_MS),
    imageDefaultSize,
    imageSteps,
    imageCfgScale,
    imageSamplerName,
    imageNegativePrompt: readOptionalEnv('IMAGE_NEGATIVE_PROMPT'),
    maxHistoryTurns: readPositiveIntEnv('MAX_HISTORY_TURNS', DEFAULT_MAX_HISTORY_TURNS),
    maxResponseChars: readPositiveIntEnv('MAX_RESPONSE_CHARS', DEFAULT_MAX_RESPONSE_CHARS),
    systemPrompt: readSystemPrompt()
  };
}

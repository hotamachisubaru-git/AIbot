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
  maxHistoryTurns: number;
  maxResponseChars: number;
  systemPrompt: string;
}

const DEFAULT_MODEL_ENDPOINT = 'http://localhost:11434/api/chat';
const DEFAULT_MODEL_NAME = 'gpt-oss:20b';
const DEFAULT_MODEL_TIMEOUT_MS = 120_000;
const DEFAULT_IMAGE_TIMEOUT_MS = 120_000;
const DEFAULT_IMAGE_SIZE = '1024x1024';
const DEFAULT_MAX_HISTORY_TURNS = 8;
const DEFAULT_MAX_RESPONSE_CHARS = 8_000;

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

function readStringEnv(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : fallback;
}

export function loadConfig(): BotConfig {
  const imageEndpoint = readOptionalEnv('IMAGE_ENDPOINT');
  const imageModel = readOptionalEnv('IMAGE_MODEL');
  const imageDefaultSize = readStringEnv('IMAGE_DEFAULT_SIZE', DEFAULT_IMAGE_SIZE);

  if ((imageEndpoint && !imageModel) || (!imageEndpoint && imageModel)) {
    throw new Error('IMAGE_ENDPOINT と IMAGE_MODEL は両方設定してください。');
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
    maxHistoryTurns: readPositiveIntEnv('MAX_HISTORY_TURNS', DEFAULT_MAX_HISTORY_TURNS),
    maxResponseChars: readPositiveIntEnv('MAX_RESPONSE_CHARS', DEFAULT_MAX_RESPONSE_CHARS),
    systemPrompt: readRequiredEnv('SYSTEM_PROMPT')
  };
}

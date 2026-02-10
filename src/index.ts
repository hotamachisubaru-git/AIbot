import { AttachmentBuilder, ChatInputCommandInteraction, Client, Events, GatewayIntentBits } from 'discord.js';
import dotenv from 'dotenv';
import { BotConfig, loadConfig } from './config';
import { ConversationStore } from './conversation-store';
import { OpenAICompatibleImageClient } from './image-client';
import { ChatMessage, OllamaCompatibleClient } from './model-client';
import { PromptStore } from './prompt-store';

dotenv.config();

let config: BotConfig;
try {
  config = loadConfig();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[起動] 設定が不正です: ${message}`);
  process.exit(1);
}

const conversationStore = new ConversationStore(Math.max(2, config.maxHistoryTurns * 2));
const promptStore = new PromptStore(config.systemPrompt);
const modelClient = new OllamaCompatibleClient({
  endpoint: config.modelEndpoint,
  modelName: config.modelName,
  apiKey: config.modelApiKey,
  timeoutMs: config.modelTimeoutMs
});
const imageClient =
  config.imageEndpoint && config.imageModel
    ? new OpenAICompatibleImageClient({
        endpoint: config.imageEndpoint,
        modelName: config.imageModel,
        apiKey: config.imageApiKey,
        timeoutMs: config.imageTimeoutMs
      })
    : undefined;

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

client.once(Events.ClientReady, (readyClient) => {
  console.log(`[準備完了] ${readyClient.user.tag} としてログインしました`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) {
    return;
  }

  if (interaction.commandName === 'ping') {
    await interaction.reply('ポン！');
    return;
  }

  if (interaction.commandName === 'reset') {
    await handleResetCommand(interaction);
    return;
  }

  if (interaction.commandName === 'history') {
    await handleHistoryCommand(interaction);
    return;
  }

  if (interaction.commandName === 'setprompt') {
    await handleSetPromptCommand(interaction);
    return;
  }

  if (interaction.commandName === 'chat') {
    await handleChatCommand(interaction);
    return;
  }

  if (interaction.commandName === 'image') {
    await handleImageCommand(interaction);
  }
});

async function handleChatCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  const userMessage = interaction.options.getString('message', true).trim();
  const startNewSession = interaction.options.getBoolean('new_session') ?? false;
  const isPrivate = interaction.options.getBoolean('private') ?? false;

  if (userMessage.length === 0) {
    await interaction.reply({
      content: 'メッセージは空にできません。',
      ephemeral: true
    });
    return;
  }

  await interaction.deferReply({ ephemeral: isPrivate });

  const conversationKey = buildConversationKey(interaction);

  try {
    await conversationStore.runExclusive(conversationKey, async () => {
      if (startNewSession) {
        conversationStore.reset(conversationKey);
      }

      const currentPrompt = promptStore.getPrompt(conversationKey);
      const history = conversationStore.getHistory(conversationKey);
      const payload: ChatMessage[] = [
        { role: 'system', content: currentPrompt },
        ...history,
        { role: 'user', content: userMessage }
      ];

      const modelReply = await modelClient.generateReply(payload);
      conversationStore.appendTurn(conversationKey, userMessage, modelReply);

      const normalizedReply = limitText(modelReply, config.maxResponseChars);
      await replyInChunks(interaction, normalizedReply, isPrivate);
    });
  } catch (error) {
    console.error('[チャット] 失敗:', error);
    await interaction.editReply(
      'モデル応答の取得に失敗しました。`MODEL_ENDPOINT` / `MODEL_NAME` / `MODEL_API_KEY` を確認してください。'
    );
  }
}

async function handleImageCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  const prompt = interaction.options.getString('prompt', true).trim();
  const requestedSize = interaction.options.getString('size');
  const imageSize = requestedSize ?? config.imageDefaultSize;
  const isPrivate = interaction.options.getBoolean('private') ?? false;

  if (prompt.length === 0) {
    await interaction.reply({
      content: 'プロンプトは空にできません。',
      ephemeral: true
    });
    return;
  }

  if (!imageClient) {
    await interaction.reply({
      content: '画像生成は未設定です。`IMAGE_ENDPOINT` と `IMAGE_MODEL` を設定してください。',
      ephemeral: true
    });
    return;
  }

  await interaction.deferReply({ ephemeral: isPrivate });

  try {
    const generated = await imageClient.generateImage({ prompt, size: imageSize });
    const attachment = new AttachmentBuilder(generated.bytes, {
      name: `generated.${extensionFromMimeType(generated.mimeType)}`
    });

    const lines = [
      `プロンプト: ${singleLine(prompt, 220)}`,
      generated.revisedPrompt ? `補正後プロンプト: ${singleLine(generated.revisedPrompt, 220)}` : undefined,
      `サイズ: ${imageSize}`
    ].filter((line): line is string => typeof line === 'string');

    await interaction.editReply({
      content: lines.join('\n'),
      files: [attachment]
    });
  } catch (error) {
    console.error('[画像生成] 失敗:', error);
    await interaction.editReply(
      '画像生成に失敗しました。`IMAGE_ENDPOINT` / `IMAGE_MODEL` / `IMAGE_API_KEY` の設定を確認してください。'
    );
  }
}

async function handleResetCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  const key = buildConversationKey(interaction);

  await conversationStore.runExclusive(key, async () => {
    conversationStore.reset(key);
    promptStore.resetPrompt(key);
  });

  await interaction.reply({
    content: '会話履歴とカスタムプロンプトをリセットしました。',
    ephemeral: true
  });
}

async function handleHistoryCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  const isPrivate = interaction.options.getBoolean('private') ?? true;
  const turns = interaction.options.getInteger('turns') ?? Math.min(10, config.maxHistoryTurns);
  const key = buildConversationKey(interaction);

  await interaction.deferReply({ ephemeral: isPrivate });

  const history = await conversationStore.runExclusive(key, async () => conversationStore.getHistory(key));
  if (history.length === 0) {
    await interaction.editReply('表示できる会話履歴がありません。`/chat` を使って会話を開始してください。');
    return;
  }

  const currentPrompt = promptStore.getPrompt(key);
  const historyText = renderHistory(history, turns, currentPrompt);
  await replyInChunks(interaction, historyText, isPrivate);
}

async function handleSetPromptCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  const isPrivate = interaction.options.getBoolean('private') ?? true;
  const resetHistory = interaction.options.getBoolean('reset_history') ?? false;
  const prompt = interaction.options.getString('content', true).trim();

  if (prompt.length === 0) {
    await interaction.reply({
      content: 'プロンプト内容は空にできません。',
      ephemeral: true
    });
    return;
  }

  const key = buildConversationKey(interaction);
  await conversationStore.runExclusive(key, async () => {
    promptStore.setPrompt(key, prompt);
    if (resetHistory) {
      conversationStore.reset(key);
    }
  });

  await interaction.deferReply({ ephemeral: isPrivate });

  const summaryLines = [
    'システムプロンプトを更新しました。',
    resetHistory ? '会話履歴もリセットしました。' : '会話履歴は維持されています。',
    '',
    '現在のプロンプト:',
    truncateForPromptView(prompt, 1600)
  ];

  await replyInChunks(interaction, summaryLines.join('\n'), isPrivate);
}

function buildConversationKey(interaction: ChatInputCommandInteraction): string {
  const guildId = interaction.guildId ?? 'dm';
  const channelId = interaction.channelId ?? 'unknown-channel';
  const userId = interaction.user.id;
  return `${guildId}:${channelId}:${userId}`;
}

async function replyInChunks(
  interaction: ChatInputCommandInteraction,
  content: string,
  isPrivate: boolean
): Promise<void> {
  const chunks = splitForDiscord(content);
  await interaction.editReply(chunks[0]);

  for (const chunk of chunks.slice(1)) {
    await interaction.followUp({
      content: chunk,
      ephemeral: isPrivate
    });
  }
}

function splitForDiscord(content: string, maxLength = 1900): string[] {
  const text = content.trim();
  if (!text) {
    return ['（応答が空でした）'];
  }

  if (text.length <= maxLength) {
    return [text];
  }

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > maxLength) {
    const candidate = remaining.slice(0, maxLength);
    const splitPoint = findSplitPoint(candidate);
    const chunk = remaining.slice(0, splitPoint).trim();

    chunks.push(chunk.length > 0 ? chunk : candidate);
    remaining = remaining.slice(splitPoint).trimStart();
  }

  if (remaining.length > 0) {
    chunks.push(remaining);
  }

  return chunks;
}

function findSplitPoint(text: string): number {
  const minSplitIndex = Math.floor(text.length * 0.6);
  const separators = ['\n\n', '\n', ' '];

  for (const separator of separators) {
    const index = text.lastIndexOf(separator);
    if (index >= minSplitIndex) {
      return index + separator.length;
    }
  }

  return text.length;
}

function limitText(text: string, maxChars: number): string {
  const normalized = text.trim();
  if (normalized.length <= maxChars) {
    return normalized;
  }

  return `${normalized.slice(0, maxChars)}\n\n[...省略: MAX_RESPONSE_CHARS を超過しました...]`;
}

function renderHistory(history: readonly ChatMessage[], turns: number, currentPrompt: string): string {
  const safeTurns = Math.max(1, turns);
  const maxMessages = safeTurns * 2;
  const slicedHistory = history.slice(-maxMessages);

  const lines: string[] = [];
  for (const [index, message] of slicedHistory.entries()) {
    const role = roleLabel(message.role);
    const preview = singleLine(message.content, 220);
    lines.push(`${index + 1}. [${role}] ${preview}`);
  }

  const shownTurns = Math.ceil(slicedHistory.length / 2);
  const totalTurns = Math.ceil(history.length / 2);

  return [
    `会話履歴 (${shownTurns}/${totalTurns} ターン)`,
    `現在のシステムプロンプト: ${singleLine(currentPrompt, 180)}`,
    '',
    ...lines
  ].join('\n');
}

function roleLabel(role: ChatMessage['role']): string {
  if (role === 'user') {
    return 'ユーザー';
  }
  if (role === 'assistant') {
    return 'アシスタント';
  }
  return 'システム';
}

function singleLine(value: string, maxLength: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength)}...`;
}

function truncateForPromptView(prompt: string, maxLength: number): string {
  const trimmed = prompt.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLength)}...`;
}

function extensionFromMimeType(mimeType: string): string {
  const normalized = mimeType.toLowerCase();
  if (normalized.includes('png')) {
    return 'png';
  }
  if (normalized.includes('jpeg') || normalized.includes('jpg')) {
    return 'jpg';
  }
  if (normalized.includes('webp')) {
    return 'webp';
  }
  return 'bin';
}

process.on('unhandledRejection', (reason) => {
  console.error('[未処理のPromise拒否]', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[未捕捉例外]', error);
  process.exit(1);
});

client.login(config.discordToken).catch((error) => {
  console.error('[起動] Discord へのログインに失敗しました:', error);
  process.exit(1);
});

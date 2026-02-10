import { REST, Routes } from 'discord.js';
import dotenv from 'dotenv';
import { commands } from './commands';

dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} を設定してください。`);
    process.exit(1);
  }
  return value;
}

const token = requireEnv('DISCORD_TOKEN');
const clientId = requireEnv('DISCORD_CLIENT_ID');
const guildIds = parseGuildIds(requireEnv('DISCORD_GUILD_ID'));

const rest = new REST({ version: '10' }).setToken(token);

function parseGuildIds(rawGuildIds: string): string[] {
  const parsed = rawGuildIds
    .split(',')
    .map((guildId) => guildId.trim())
    .filter((guildId) => guildId.length > 0);

  const uniqueGuildIds = [...new Set(parsed)];
  if (uniqueGuildIds.length === 0) {
    console.error('DISCORD_GUILD_ID には少なくとも 1 つのギルド ID を指定してください。');
    process.exit(1);
  }

  const invalidGuildIds = uniqueGuildIds.filter((guildId) => !/^\d+$/.test(guildId));
  if (invalidGuildIds.length > 0) {
    console.error(
      `DISCORD_GUILD_ID に不正な値があります: ${invalidGuildIds.join(', ')}。カンマ区切りの数値ギルド ID を指定してください。`
    );
    process.exit(1);
  }

  return uniqueGuildIds;
}

async function deployCommands() {
  const failedGuildIds: string[] = [];

  try {
    console.log(`${guildIds.length} 件のギルド向けにアプリケーション (/) コマンドの更新を開始します。`);

    for (const guildId of guildIds) {
      try {
        await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
        console.log(`ギルド ${guildId} のアプリケーション (/) コマンドを更新しました。`);
      } catch (error) {
        failedGuildIds.push(guildId);
        console.error(`ギルド ${guildId} へのコマンド登録に失敗しました:`, error);
      }
    }
  } catch (error) {
    console.error('コマンド配備中に失敗しました:', error);
    failedGuildIds.push(...guildIds);
  }

  if (failedGuildIds.length > 0) {
    console.error(
      `${failedGuildIds.length} 件のギルドでコマンド配備に失敗しました: ${failedGuildIds.join(', ')}`
    );
    process.exit(1);
  }

  console.log('すべてのギルドでアプリケーション (/) コマンドの更新が完了しました。');
}

deployCommands();

import { SlashCommandBuilder } from 'discord.js';

const commandBuilders = [
  new SlashCommandBuilder()
    .setName('ping')
    .setDescription('ボットの疎通確認をします'),
  new SlashCommandBuilder()
    .setName('chat')
    .setDescription('GPTと会話します')
    .addStringOption((option) =>
      option
        .setName('message')
        .setDescription('送信するメッセージ')
        .setRequired(true)
        .setMaxLength(500)
    )
    .addBooleanOption((option) =>
      option
        .setName('new_session')
        .setDescription('過去の履歴を破棄して新しい会話として送信する')
    )
    .addBooleanOption((option) =>
      option
        .setName('private')
        .setDescription('返信を自分だけに表示する (エフェメラル)')
    ),
  new SlashCommandBuilder()
    .setName('image')
    .setDescription('画像を生成します（画像モデルが別途必要）')
    .addStringOption((option) =>
      option
        .setName('prompt')
        .setDescription('画像生成プロンプト')
        .setRequired(true)
        .setMaxLength(1000)
    )
    .addStringOption((option) =>
      option
        .setName('size')
        .setDescription('画像サイズ')
        .addChoices(
          { name: '1024x1024', value: '1024x1024' },
          { name: '1536x1024', value: '1536x1024' },
          { name: '1024x1536', value: '1024x1536' }
        )
    )
    .addBooleanOption((option) =>
      option
        .setName('private')
        .setDescription('結果を自分だけに表示する (エフェメラル)')
    ),
  new SlashCommandBuilder()
    .setName('reset')
    .setDescription('あなたの会話履歴とカスタムプロンプトをリセットします'),
  new SlashCommandBuilder()
    .setName('history')
    .setDescription('直近の会話履歴を表示します')
    .addIntegerOption((option) =>
      option
        .setName('turns')
        .setDescription('表示する会話ターン数 (1-20)')
        .setMinValue(1)
        .setMaxValue(20)
    )
    .addBooleanOption((option) =>
      option
        .setName('private')
        .setDescription('履歴を自分だけに表示する (エフェメラル)')
    ),
  new SlashCommandBuilder()
    .setName('setprompt')
    .setDescription('会話に使うシステムプロンプトを更新します')
    .addStringOption((option) =>
      option
        .setName('content')
        .setDescription('新しいプロンプト内容')
        .setRequired(true)
        .setMaxLength(2000)
    )
    .addBooleanOption((option) =>
      option
        .setName('private')
        .setDescription('結果を自分だけに表示する (エフェメラル)')
    )
    .addBooleanOption((option) =>
      option
        .setName('reset_history')
        .setDescription('変更後に会話履歴をクリアする')
    )
];

export const commands = commandBuilders.map((command) => command.toJSON());

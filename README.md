# Discordボット (TypeScript + gpt-oss:20b)

`/chat` で `gpt-oss:20b` と会話できる Discord ボットです。Ollama 互換 API を前提にしています。

`gpt-oss:20b` はテキスト生成モデルのため、画像生成はできません。画像は `/image` で別の画像生成 API を利用します。

## 1. Discordボットの作成

1. [Discord 開発者ポータル](https://discord.com/developers/applications) で新しいアプリケーション (`New Application`) を作成
2. `Bot` タブでボットを追加 (`Add Bot`)
3. `TOKEN` を発行して控える (`DISCORD_TOKEN` に設定)
4. `General Information` の `APPLICATION ID` を控える (`DISCORD_CLIENT_ID` に設定)
5. Discord クライアントで開発者モードを有効化し、テスト用サーバーの ID を取得 (`DISCORD_GUILD_ID` に設定。複数指定時はカンマ区切り)

## 2. 必要な権限

このボットはスラッシュコマンド専用です。最低限以下を設定してください。

- OAuth2 スコープ: `bot`, `applications.commands`
- ボット権限 (招待時): `View Channels`, `Send Messages`
- ゲートウェイインテント (Bot タブ): `SERVER MEMBERS INTENT` / `MESSAGE CONTENT INTENT` / `PRESENCE INTENT` は不要 (OFF のままで可)
- コード上で使用する Intent: `Guilds` のみ

## 3. インストール

```bash
npm install
```

## 4. 環境変数

`.env.example` を `.env` にコピーして設定します。

必須:

- `DISCORD_TOKEN`
- `DISCORD_CLIENT_ID`
- `DISCORD_GUILD_ID` (例: `123456789012345678,234567890123456789`)
- `SYSTEM_PROMPT`

任意 (未設定時は既定値を利用):

- `MODEL_ENDPOINT` (既定値: `http://localhost:11434/api/chat`)
- `MODEL_NAME` (既定値: `gpt-oss:20b`)
- `MODEL_API_KEY`
- `MODEL_TIMEOUT_MS` (既定値: `120000`)
- `IMAGE_ENDPOINT` (例: `https://api.openai.com/v1/images/generations`)
- `IMAGE_MODEL` (例: `gpt-image-1`)
- `IMAGE_API_KEY`
- `IMAGE_TIMEOUT_MS` (既定値: `120000`)
- `IMAGE_DEFAULT_SIZE` (既定値: `1024x1024`)
- `MAX_HISTORY_TURNS` (既定値: `8`)
- `MAX_RESPONSE_CHARS` (既定値: `8000`)

## 5. スラッシュコマンドの登録

```bash
npm run deploy:commands
# または
npm run register
```

## 6. 実行

開発:

```bash
npm run dev
```

本番:

```bash
npm run build
npm run start
```

## 7. コマンド

- `/ping`: 疎通確認
- `/chat message:<text> [new_session] [private]`: モデルと会話
- `/image prompt:<text> [size] [private]`: 画像を生成
- `/history [turns] [private]`: 直近の会話履歴を表示
- `/setprompt content:<text> [private] [reset_history]`: 会話プロンプトを変更
- `/reset`: 自分の会話履歴とカスタムプロンプトをリセット

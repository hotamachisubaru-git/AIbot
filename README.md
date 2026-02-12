# Discordボット (TypeScript + gpt-oss:20b)

`/chat` で `gpt-oss:20b` と会話できる Discord ボットです。Ollama 互換 API を前提にしています。

`gpt-oss:20b` はテキスト生成モデルのため、画像生成はできません。画像は `/image` で SDXL (Stable Diffusion WebUI API) を利用します。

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
  - 複数行で書きたい場合は `SYSTEM_PROMPT=1行目` の直後に改行して続けて書けます (次の `KEY=VALUE` 行までを連結)。
  - 1 行で書く場合は `\n` も利用できます。

任意 (未設定時は既定値を利用):

- `MODEL_ENDPOINT` (既定値: `http://localhost:11434/api/chat`)
- `MODEL_NAME` (既定値: `gpt-oss:20b`)
- `MODEL_API_KEY`
- `MODEL_TIMEOUT_MS` (既定値: `120000`)
- `IMAGE_ENDPOINT` (例: `http://localhost:7860` または `http://localhost:7860/sdapi/v1/txt2img`)
- `IMAGE_MODEL` (例: `sdxl` または WebUI 上のチェックポイント名。未設定時は現在ロード中のモデルを使用)
- `IMAGE_API_KEY` (リバースプロキシで認証が必要な場合)
- `IMAGE_TIMEOUT_MS` (既定値: `120000`)
- `IMAGE_DEFAULT_SIZE` (既定値: `1024x1024`)
- `IMAGE_STEPS` (既定値: `25`)
- `IMAGE_CFG_SCALE` (既定値: `6.5`)
- `IMAGE_SAMPLER_NAME` (既定値: `DPM++ 2M Karras`)
- `IMAGE_NEGATIVE_PROMPT` (既定値: 未設定)
- `MAX_HISTORY_TURNS` (既定値: `8`)
- `MAX_RESPONSE_CHARS` (既定値: `8000`)

SDXL を使う場合:

- Stable Diffusion WebUI を `--api` 付きで起動してください。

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
- `/reply message_id:<id> [instruction] [new_session] [private]`: 指定メッセージに対する返信文を生成し、メッセージ返信として投稿（`private:true` はプレビューのみ）
- `/regen [private]`: 直前の `/reply` を同条件で再生成して再返信（`private` 省略時は前回 `/reply` の公開/非公開設定を引き継ぎ）
- `/image prompt:<text> [size] [private]`: SDXL で画像を生成
- `/history [turns] [private]`: 直近の会話履歴を表示
- `/setprompt content:<text> [private] [reset_history]`: 会話プロンプトを変更 (`reset_history` 省略時は `true`)
- `/setcharacter character:<name> [private] [reset_history]`: 主要キャラ5人の口調プリセットを適用 (`reset_history` 省略時は `true`)
- `/reset`: 自分の会話履歴とカスタムプロンプトをリセット

## 8. キャラ口調を安定させるコツ

- `/setprompt` でキャラクター設定を変更した直後は、履歴をリセットした状態で会話を開始する
- `/chat` の `new_session:true` を使うと、直前の会話に引きずられにくくなる
- キャラ設定には「一人称」「語尾」「禁止したい言い回し」を明示する

`/setcharacter` で選べるキャラクター:

- 鹿目まどか
- 暁美ほむら
- 美樹さやか
- 巴マミ
- 佐倉杏子

補足:

- `巴マミ` 選択時に「決め台詞」「必殺技」「技名」を聞かれた場合は、固定で `ティロ・フィナーレ！` を返します。

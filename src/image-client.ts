export interface ImageGenerationRequest {
  prompt: string;
  size: string;
}

export interface GeneratedImage {
  bytes: Buffer;
  mimeType: string;
  revisedPrompt?: string;
}

export interface OpenAICompatibleImageClientOptions {
  endpoint: string;
  modelName: string;
  apiKey?: string;
  timeoutMs: number;
}

export class OpenAICompatibleImageClient {
  constructor(private readonly options: OpenAICompatibleImageClientOptions) {}

  async generateImage(request: ImageGenerationRequest): Promise<GeneratedImage> {
  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), this.options.timeoutMs);

  try {
    const [w, h] = request.size.split('x').map(v => parseInt(v, 10));

    const response = await fetch("http://localhost:7860/sdapi/v1/txt2img", {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: request.prompt,
        width: w,
        height: h,
        steps: 25,
        cfg_scale: 6.5,
        sampler_name: "DPM++ 2M Karras"
      }),
      signal: abortController.signal
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const data = await response.json();
    const b64 = data.images?.[0];
    if (!b64) throw new Error('SDXL から画像が返されませんでした。');

    return {
      bytes: Buffer.from(b64, 'base64'),
      mimeType: 'image/png'
    };
  } finally {
    clearTimeout(timeout);
  }
}


  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (this.options.apiKey) {
      headers.Authorization = `Bearer ${this.options.apiKey}`;
    }

    return headers;
  }

  private async downloadImage(
    imageUrl: string,
    revisedPrompt: string | undefined,
    signal: AbortSignal
  ): Promise<GeneratedImage> {
    const response = await fetch(imageUrl, { signal });
    if (!response.ok) {
      const body = truncateErrorBody(await response.text());
      throw new Error(
        `画像のダウンロードに失敗しました: ${response.status} ${response.statusText}${body ? ` | ${body}` : ''}`
      );
    }

    const contentType = response.headers.get('content-type');
    const mimeType = contentType ? contentType.split(';')[0].trim() : 'image/png';
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length === 0) {
      throw new Error('ダウンロードした画像データが空でした。');
    }

    return {
      bytes,
      mimeType: mimeType || 'image/png',
      revisedPrompt
    };
  }
}

function decodeBase64Image(value: string): Buffer {
  const normalized = value.trim();
  const bytes = Buffer.from(normalized, 'base64');
  if (bytes.length === 0) {
    throw new Error('デコード後の画像データが空でした。');
  }
  return bytes;
}

function extractFirstImageEntry(
  payload: unknown
): { b64_json?: string; url?: string; revised_prompt?: string } | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }

  const data = payload.data;
  if (!Array.isArray(data) || data.length === 0) {
    return undefined;
  }

  const first = data[0];
  if (!isRecord(first)) {
    return undefined;
  }

  return first;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function truncateErrorBody(value: string, maxLength = 300): string {
  const normalized = value.trim().replace(/\s+/g, ' ');
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength)}...`;
}

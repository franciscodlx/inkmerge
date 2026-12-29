import { MAX_BYTES, readNote } from '@/application/read-note';
import { type AskModel, bedrockReader } from '@/infrastructure/bedrock-handwriting-reader';
import { pngSize } from '@/infrastructure/png';
import { takeReading } from '@/infrastructure/reading-quota';

export const maxDuration = 45;

let model: AskModel | undefined;

export async function POST(request: Request): Promise<Response> {
  const { BEDROCK_REGION: region, BEDROCK_MODEL_ID: modelId } = process.env;
  const url = process.env.AMPLIFY_BACKEND_URL;
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!region || !modelId || !url || !key) return answer(503);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return answer(413);

  const ask = (model ??= bedrockReader(region, modelId));
  const result = await readNote(
    {
      authorization: request.headers.get('authorization'),
      png: new Uint8Array(await request.arrayBuffer()),
    },
    { sizeOf: pngSize, takeReading: (authorization) => takeReading(url, key, authorization), ask },
  );
  return answer(result.status, result.status === 200 ? { note: result.note } : {});
}

const answer = (status: number, body: object = {}): Response =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

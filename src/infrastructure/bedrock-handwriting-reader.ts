import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { noteFrom } from '@/domain/handwriting';
import { HANDWRITING_PROMPT, MAX_ANSWER_TOKENS } from './handwriting-prompt';

export interface ModelAnswer {
  readonly note: string | null;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export type AskModel = (png: Uint8Array) => Promise<ModelAnswer>;

const TIMEOUT_MS = 12_000;

/** Server only. Credentials come from the app's own role, so there is no key to keep. */
export const bedrockReader = (region: string, modelId: string): AskModel => {
  const client = new BedrockRuntimeClient({ region, maxAttempts: 2 });
  return async (png) => {
    const { output, usage, stopReason } = await client.send(
      new ConverseCommand({
        modelId,
        system: [{ text: HANDWRITING_PROMPT }],
        messages: [{ role: 'user', content: [{ image: { format: 'png', source: { bytes: png } } }] }],
        inferenceConfig: { maxTokens: MAX_ANSWER_TOKENS },
        // Claude thinks before answering unless told not to, and that is billed as output.
        ...(modelId.includes('anthropic.') && {
          additionalModelRequestFields: { thinking: { type: 'disabled' } },
        }),
      }),
      { abortSignal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    const text = (output?.message?.content ?? []).map((block) => block.text ?? '').join('');
    return {
      // An answer that was cut short is not what the pen wrote.
      note: stopReason === 'end_turn' ? noteFrom(text) : null,
      inputTokens: usage?.inputTokens ?? 0,
      outputTokens: usage?.outputTokens ?? 0,
    };
  };
};

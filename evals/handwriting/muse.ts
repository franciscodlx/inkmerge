import { noteFrom } from '@/domain/handwriting';
import type { AskModel } from '@/infrastructure/bedrock-handwriting-reader';
import { HANDWRITING_PROMPT } from '@/infrastructure/handwriting-prompt';

interface Completion {
  readonly choices?: readonly {
    readonly finish_reason?: string;
    readonly message?: { readonly content?: string };
  }[];
  readonly usage?: { readonly prompt_tokens?: number; readonly completion_tokens?: number };
}

/** For the comparison only. The deployed app never talks to it. */
export const museReader =
  (apiKey: string, model: string): AskModel =>
  async (png) => {
    const response = await fetch('https://api.meta.ai/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        reasoning_effort: 'low',
        max_completion_tokens: 1000,
        messages: [
          { role: 'system', content: HANDWRITING_PROMPT },
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: { url: `data:image/png;base64,${Buffer.from(png).toString('base64')}` },
              },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`Meta answered ${response.status}`);
    const { choices, usage } = (await response.json()) as Completion;
    const choice = choices?.[0];
    return {
      note: choice?.finish_reason === 'stop' ? noteFrom(choice.message?.content ?? '') : null,
      inputTokens: usage?.prompt_tokens ?? 0,
      outputTokens: usage?.completion_tokens ?? 0,
    };
  };

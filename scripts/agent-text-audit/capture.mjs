import { writeFileSync } from 'node:fs';

export default function capture(pi) {
  pi.on('before_agent_start', event => {
    const capture = process.env.BUBBLES_PROMPT_CAPTURE;
    if (capture) writeFileSync(capture, event.systemPrompt, { mode: 0o600 });
  });
  pi.on('before_provider_request', ({ payload }) => {
    if ('contents' in payload) {
      return { ...payload, generationConfig: { ...payload.generationConfig, maxOutputTokens: 8_192 } };
    }
    const outputLimit = Object.hasOwn(payload, 'max_completion_tokens') ? 'max_completion_tokens' : 'max_tokens';
    return { ...payload, [outputLimit]: 8_192 };
  });
}

import { writeFileSync } from 'node:fs';

export default function capture(pi) {
  pi.on('before_agent_start', event => {
    const capture = process.env.BUBBLES_PROMPT_CAPTURE;
    if (capture) writeFileSync(capture, event.systemPrompt, { mode: 0o600 });
  });
  pi.on('before_provider_request', ({ payload }) => ({
    ...payload,
    max_tokens: 8_192,
  }));
}

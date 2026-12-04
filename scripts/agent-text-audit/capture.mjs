import { writeFileSync } from 'node:fs';

export default function capture(pi) {
  pi.on('before_agent_start', event => {
    writeFileSync(process.env.BUBBLES_PROMPT_CAPTURE, event.systemPrompt, { mode: 0o600 });
  });
}

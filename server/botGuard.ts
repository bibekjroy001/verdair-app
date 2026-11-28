import type { IncomingMessage } from 'node:http';
import { checkBotId } from 'botid/server';

/** True for automated clients that are not known good bots. If the check itself fails, the request is refused. */
export async function isBlockedBot(req: IncomingMessage): Promise<boolean> {
  try {
    const verdict = await checkBotId({ advancedOptions: { headers: req.headers, checkLevel: 'basic' } });
    return verdict.isBot && !verdict.isVerifiedBot;
  } catch (err) {
    console.warn('[botid] check failed:', err instanceof Error ? err.message : err);
    return true;
  }
}
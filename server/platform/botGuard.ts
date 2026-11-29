import type { IncomingMessage } from 'node:http';
import { checkBotId } from 'botid/server';
import { errorMessage } from './errors.ts';

/** True for automated clients that are not known good bots (such as search engines). If the check fails, we block the request to be safe. */
export async function isBlockedBot(req: IncomingMessage): Promise<boolean> {
  try {
    const verdict = await checkBotId({ advancedOptions: { headers: req.headers, checkLevel: 'basic' } });
    return verdict.isBot && !verdict.isVerifiedBot;
  } catch (error) {
    console.warn('[botid] check failed:', errorMessage(error));
    return true;
  }
}

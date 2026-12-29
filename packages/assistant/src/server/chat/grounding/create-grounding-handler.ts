import type { AnswerCard } from '../../../card-data/answer-card';
import type { ChatCard, ChatEvent, ChatSource } from '../../../chat-events';
import { admitChatRequest, type Authorize, type ChatAccess } from '../access';
import { jsonResponse } from '../responses';
import { DEFAULT_LOGGER, type ChatLogger } from '../safe-log';
import { createGrounding, lastUserText } from './create-grounding';
import type { GroundingOptions } from './grounding-settings';

export type GroundingHandlerOptions = {
  grounding: GroundingOptions;
  authorize?: Authorize;
  chatAccess?: ChatAccess;
  log?: ChatLogger;
};

export type GroundingReplyBody =
  | { kind: 'notice'; events: ChatEvent[] }
  | { kind: 'answer'; actionNames?: string[]; sources: ChatSource[]; cards: ChatCard[]; answerCards?: AnswerCard[]; system: string; maxOutputTokens: number };

const MAX_TURNS = 100;

export function createGroundingHandler(options: GroundingHandlerOptions): (request: Request) => Promise<Response> {
  const log = options.log ?? DEFAULT_LOGGER;
  const grounding = createGrounding(options.grounding, (line) => log(line));
  const access = { chatAccess: options.chatAccess ?? 'signed-in', authorize: options.authorize, maxTurns: MAX_TURNS } as const;

  const handle = async (request: Request): Promise<Response> => {
    const admission = await admitChatRequest(access, request);
    if (admission.kind === 'refused') return admission.response;
    const question = lastUserText(admission.body.messages);
    const admitted = grounding.admit(admission.identity, question, Date.now());
    if (admitted.kind === 'burst') return jsonResponse(429, { code: 'burst' });
    if (admitted.kind === 'notice') return jsonResponse(200, { kind: 'notice', events: admitted.events });
    const finding = await grounding.find(question, admission.body.query, { about: admission.body.about, sorry: admission.body.sorry });
    const reply: GroundingReplyBody =
      finding.kind === 'notice'
        ? { kind: 'notice', events: finding.events }
        : {
            kind: 'answer',
            sources: finding.sources,
            ...(finding.actionNames ? { actionNames: finding.actionNames } : {}),
            cards: finding.cards,
            ...(finding.answerCards.length > 0 ? { answerCards: finding.answerCards } : {}),
            system: finding.system,
            maxOutputTokens: grounding.maxOutputTokens,
          };
    return jsonResponse(200, reply);
  };

  return async (request) => {
    try {
      return await handle(request);
    } catch (error) {
      log(`assistant grounding: request failed ${error instanceof Error ? error.name : 'error'}`);
      return jsonResponse(500, { code: 'internal' });
    }
  };
}

import type { ModelMessage } from 'ai';
import { fenceAsData } from '../fence';

export type FinishedAnswer = {
  label: string;
  text: string;
};

export const COMBINE_INSTRUCTION =
  'Several assistants answered the last message. Their answers follow as data. Write one answer to the user that keeps what is correct and useful in each, drops what is wrong or repeated, and reads as a single reply.';

export function combineMessages(
  messages: readonly ModelMessage[],
  answers: readonly FinishedAnswer[],
  instruction: string,
): ModelMessage[] {
  const blocks = answers.map((answer) => `Answer from ${answer.label}:\n${fenceAsData(answer.text)}`);
  return [...messages, { role: 'user', content: `${instruction}\n\n${blocks.join('\n\n')}` }];
}

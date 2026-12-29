import { expect, it } from 'vitest';
import { endsWithQuestion } from '@/lib/ends-with-question';

it.each([
  'Should I wait for your phone check before pushing to production?',
  'All done.\n\nWant me to deploy it?\n',
  '**Which one do you want?**',
  'Shall I do (a) or (b)? ',
  'Is it called "main?"',
  'Which one?\n\n- A: line\n- B: tray',
  'Which one?\n1. Line\n2) Tray',
  'להמשיך?', '続けますか？', 'هل أكمل؟',
])('sees the question in %j', (reply) => {
  expect(endsWithQuestion(reply)).toBe(true);
});

it.each([
  null, undefined, '', '\n', 'Done.', 'Why did it fail? The port was taken.', 'What changed?\n\nOnly the logo.',
  '- one\n- two', 'Run this:\n```\nwho?\n```', 'Fixed.\n```sh\nls a?\n```\n', 'See https://x.y/?a=1',
])('sees none in %j', (reply) => {
  expect(endsWithQuestion(reply)).toBe(false);
});

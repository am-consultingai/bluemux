import { readPromptText } from '@/lib/claude-prompt-row';
import { getLastKeyAt, takeTurn, withInputHeld } from '@/lib/terminal-input-gate';
import { captureStyledScreen, getSessionSize, isInCopyMode, pasteText, pressKey } from '@/lib/tmux';

const COMMAND = '/rename ';
const MAX_NAME_LENGTH = 100;
/** The prompt sign, the space after it, and room for the cursor. */
const ROW_MARGIN = 4;
const LOOK_INTERVAL_MS = 50;
const LOOK_FOR_MS = 1_000;

const segmenter = new Intl.Segmenter();
const splitCharacters = (text: string): string[] => [...segmenter.segment(text)].map(({ segment }) => segment);

const isWide = (character: string): boolean => /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(character);

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** One line, and not longer than Claude's prompt can show in one row. */
export const toClaudeName = (name: string, cols: number): string => {
  const cleaned = name.replace(/[\p{Cc}\s]+/gu, ' ').trim();
  const room = cols - COMMAND.length - ROW_MARGIN;
  let width = 0;
  let result = '';
  for (const character of splitCharacters(cleaned)) {
    width += isWide(character) ? 2 : 1;
    if (width > room || result.length + character.length > MAX_NAME_LENGTH) break;
    result += character;
  }
  return result.trim();
};

export type TRenameResult =
  | 'sent'
  /** Nothing was typed. It can be tried again later. */
  | 'not-now'
  /** It was typed, didn't appear as expected, and was removed again if that could be done without harm. */
  | 'removed';

const typeRenameNow = async (tmuxSession: string, name: string): Promise<TRenameResult> => {
  const readPrompt = async (): Promise<string | null> => readPromptText(await captureStyledScreen(tmuxSession));
  const size = await getSessionSize(tmuxSession);
  const claudeName = toClaudeName(name, size?.cols ?? 0);
  if (!claudeName) return 'removed';
  if (await isInCopyMode(tmuxSession) || await readPrompt() !== '') return 'not-now';

  return withInputHeld(tmuxSession, async () => {
    const command = COMMAND + claudeName;
    await pasteText(tmuxSession, command);
    let prompt: string | null = null;
    for (const deadline = Date.now() + LOOK_FOR_MS; Date.now() < deadline;) {
      await sleep(LOOK_INTERVAL_MS);
      prompt = await readPrompt();
      if (prompt !== command) continue;
      await pressKey(tmuxSession, 'Enter');
      return 'sent';
    }
    // Another program typed after it, and Backspace would take that away
    if (prompt?.includes(command) && !prompt.endsWith(command)) return 'removed';
    // What the user typed just before the paste stays
    await pressKey(tmuxSession, 'BSpace', splitCharacters(command).length);
    return 'removed';
  });
};

/** Types `/rename` into the Claude in this terminal, if nothing the user does can get mixed up with it. */
export const typeRename = (tmuxSession: string, name: string): Promise<TRenameResult> => {
  const askedAt = Date.now();
  return takeTurn(tmuxSession, async () => {
    // Something was typed while this waited, and may not be on the screen yet
    if (getLastKeyAt(tmuxSession) >= askedAt) return 'not-now';
    return typeRenameNow(tmuxSession, name);
  });
};

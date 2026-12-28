const PROMPT_SIGN = '❯';
const RULE = /─{10,}/;
const STYLE = /\x1b\[([\d;:]*)m/g;

interface IStyledChar {
  char: string;
  isDim: boolean;
  isInverse: boolean;
}

const readStyledRow = (row: string): IStyledChar[] => {
  const chars: IStyledChar[] = [];
  let isDim = false;
  let isInverse = false;
  let position = 0;
  const addUntil = (end: number): void => {
    for (const char of row.slice(position, end)) chars.push({ char, isDim, isInverse });
  };
  for (const match of row.matchAll(STYLE)) {
    addUntil(match.index);
    position = match.index + match[0].length;
    const codes = match[1].split(';');
    for (let i = 0; i < codes.length; i++) {
      const code = codes[i] || '0';
      // The numbers after these are colours
      if (code === '38' || code === '48') i += codes[i + 1] === '5' ? 2 : 4;
      else if (code === '0') { isDim = false; isInverse = false; }
      else if (code === '2') isDim = true;
      else if (code === '22') isDim = false;
      else if (code === '7') isInverse = true;
      else if (code === '27') isInverse = false;
    }
  }
  addUntil(row.length);
  return chars;
};

const toPlain = (row: string): string => row.replace(STYLE, '');

/**
 * What stands at Claude's prompt, from the screen with its styles, or null if there is no prompt of one row: Claude
 * shows a question or a menu, or the text has several rows. A suggestion in dim letters counts as empty.
 */
export const readPromptText = (screen: string): string | null => {
  const rows = screen.split('\n');
  const index = rows.findLastIndex((row) => toPlain(row).startsWith(PROMPT_SIGN));
  if (index < 1 || !RULE.test(toPlain(rows[index - 1])) || !RULE.test(toPlain(rows[index + 1] ?? ''))) return null;

  const chars = readStyledRow(rows[index]).slice(1);
  if (chars[0] && /\s/.test(chars[0].char)) chars.shift();
  // The cursor stands on the first letter of the suggestion, which isn't dim then
  const isSuggestion = chars.length > 1 && chars[0].isInverse && chars[1].isDim;
  const typed = chars.filter(({ isDim }, i) => !isDim && !(i === 0 && isSuggestion));
  return typed.map(({ char }) => char).join('').trimEnd();
};

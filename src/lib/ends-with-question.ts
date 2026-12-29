const LIST_ITEM = /^\s*(?:[-*+•]|\d+[.)]|[A-Za-z][.)])\s/;
const FENCED_CODE = /^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1.*$/gm;
/** What may stand behind the question mark: closing Markdown, quotes and brackets. */
const CLOSING = /[\s*_~`"'”’»)\]]+$/;
const QUESTION_MARKS = ['?', '？', '؟'];

const isQuestion = (line: string): boolean => QUESTION_MARKS.includes(line.replace(CLOSING, '').slice(-1));

/** Whether a reply leaves the user with a question. The choices may be listed below it. */
export const endsWithQuestion = (reply: string | null | undefined): boolean => {
  const lines = (reply ?? '').replace(FENCED_CODE, '').split('\n').filter((line) => line.trim());
  const last = lines.at(-1);
  if (!last) return false;
  if (isQuestion(last)) return true;
  const beforeList = lines.findLastIndex((line) => !LIST_ITEM.test(line));
  return beforeList >= 0 && beforeList < lines.length - 1 && isQuestion(lines[beforeList]);
};

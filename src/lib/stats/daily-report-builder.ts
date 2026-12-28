import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { getShellPath } from '@/lib/preflight';
import { getConfig, type TNoteSummaryProvider } from '@/lib/config-store';
import type { ISessionData } from './session-extracts';
import { runStatsQuery } from './stats-client';
import type { IDailyReportDay } from '@/types/stats';

const CACHE_DIR = path.join(os.homedir(), '.bluemux', 'stats', 'daily-reports');

// --- Cache read/write ---

export const readAllCachedReports = async (): Promise<Record<string, IDailyReportDay>> => {
  const result: Record<string, IDailyReportDay> = {};
  try {
    const files = await fs.readdir(CACHE_DIR);
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      try {
        const content = await fs.readFile(path.join(CACHE_DIR, file), 'utf-8');
        const data = JSON.parse(content) as IDailyReportDay;
        if (data.date && data.brief) {
          result[data.date] = data;
        }
      } catch {
        // skip malformed files
      }
    }
  } catch {
    // directory doesn't exist yet
  }
  return result;
};

const writeCachedReport = async (report: IDailyReportDay): Promise<void> => {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(
    path.join(CACHE_DIR, `${report.date}.json`),
    JSON.stringify(report, null, 2),
    'utf-8',
  );
};

// --- CLI summary generation ---

const buildPromptData = (sessions: ISessionData[]): string => {
  return sessions
    .map((s) => {
      const time = new Date(Number(s.start)).toTimeString().slice(0, 5);
      return `[${time}] [${s.provider}] [${s.project}] msgs=${s.msgCount}, tools=${s.toolCount} | ${s.firstMessage}`;
    })
    .join('\n');
};

const callClaudeCli = async (input: string, systemPrompt: string): Promise<string> => {
  const resolvedPath = await getShellPath();
  return new Promise((resolve, reject) => {
    const child = execFile(
      'claude',
      ['-p'],
      { timeout: 120_000, maxBuffer: 1024 * 1024, env: { ...process.env, PATH: resolvedPath } },
      (error, stdout) => {
        if (error) {
          reject(new Error(`claude -p failed: ${error.message}`));
          return;
        }
        resolve(stdout.trim());
      },
    );
    child.stdin?.write(`${systemPrompt}\n\n${input}`);
    child.stdin?.end();
  });
};

const callCodexCli = async (input: string, systemPrompt: string): Promise<string> => {
  const resolvedPath = await getShellPath();
  const prompt = `${systemPrompt}\n\n${input}`;
  const outputPath = path.join(
    os.tmpdir(),
    `bluemux-daily-report-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`,
  );
  return new Promise((resolve, reject) => {
    const child = execFile(
      'codex',
      [
        'exec',
        '--skip-git-repo-check',
        '--ephemeral',
        '--sandbox',
        'read-only',
        '-c',
        'approval_policy="never"',
        '-o',
        outputPath,
        prompt,
      ],
      { timeout: 120_000, maxBuffer: 1024 * 1024, env: { ...process.env, PATH: resolvedPath } },
      async (error, stdout, stderr) => {
        if (error) {
          await fs.unlink(outputPath).catch(() => {});
          reject(new Error(`codex exec failed: ${error.message}${stderr ? `: ${stderr.trim()}` : ''}`));
          return;
        }
        const output = await fs.readFile(outputPath, 'utf-8').catch(() => stdout);
        await fs.unlink(outputPath).catch(() => {});
        resolve(output.trim());
      },
    );
    child.stdin?.end();
  });
};

const callSummaryCli = (
  provider: TNoteSummaryProvider,
  input: string,
  systemPrompt: string,
): Promise<string> =>
  provider === 'codex'
    ? callCodexCli(input, systemPrompt)
    : callClaudeCli(input, systemPrompt);

const LOCALE_LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  ko: 'Korean (한국어)',
  ja: 'Japanese (日本語)',
  'zh-CN': 'Simplified Chinese (简体中文)',
  'zh-TW': 'Traditional Chinese (繁體中文)',
  de: 'German (Deutsch)',
  es: 'Spanish (Español)',
  fr: 'French (Français)',
  'pt-BR': 'Brazilian Portuguese (Português do Brasil)',
  ru: 'Russian (Русский)',
  tr: 'Turkish (Türkçe)',
};

const resolveLanguageName = (locale: string): string =>
  LOCALE_LANGUAGE_NAMES[locale] ?? LOCALE_LANGUAGE_NAMES.en;

const SUMMARY_PROMPT = (date: string, locale: string) => {
  const languageName = resolveLanguageName(locale);
  return `Summarize the Claude and Codex session history for ${date}.

Output format (use exactly this structure):

[BRIEF]
A 2-3 line summary of the entire day. Use terse noun-form phrases. Plain text only. No markdown headings (#) or separators (---).

[DETAIL]
## Project Name
### Major Feature / Area
- One-line task summary
- One-line task summary
### Another Feature / Area
- One-line task summary

Rules:
- The [BRIEF] and [DETAIL] tags must each appear exactly once, at the start of a line.
- Do not insert meta text outside the tags (separators, numbering, explanations).
- Always include the "## Project Name" heading, even when there is only one project.
- Each item is a single line — no filenames, no code snippets.
- Use terse noun-form phrases (e.g. "Fix login logic", "Improve mobile layout"). Avoid finished-sentence / past-tense forms.
- Focus on WHAT, not HOW.
- Skip trivial chatter (greetings, one-off questions, commit commands).
- IMPORTANT: Write ALL brief and detail content in ${languageName}. Keep the [BRIEF] / [DETAIL] tags and markdown syntax (##, ###, -) as-is in English.

Data:`;
};

const stripTrailingMarkdownNoise = (text: string): string =>
  text.replace(/[\s#\-]*$/, '').trim();

const parseSummaryResponse = (response: string): { brief: string; detail: string } => {
  const briefMatch = response.match(/\[BRIEF\]\s*\n([\s\S]*?)(?=\[DETAIL\])/);
  const detailMatch = response.match(/\[DETAIL\]\s*\n([\s\S]*?)$/);

  return {
    brief: briefMatch ? stripTrailingMarkdownNoise(briefMatch[1]) : response.slice(0, 500),
    detail: detailMatch ? detailMatch[1].trim() : '',
  };
};

// --- Public API ---

export const generateDailyReport = async (
  date: string,
  force = false,
  locale = 'en',
  provider?: TNoteSummaryProvider,
): Promise<IDailyReportDay> => {
  const config = await getConfig();
  const summaryProvider = provider ?? (config.noteSummaryProvider === 'codex' ? 'codex' : 'claude');

  if (!force) {
    const existing = await readCachedReport(date);
    if (existing && existing.locale === locale && (existing.provider ?? 'claude') === summaryProvider) return existing;
  }

  const sessions = await runStatsQuery('sessionsForDate', date);
  if (sessions.length === 0) {
    const empty: IDailyReportDay = {
      date,
      brief: 'No activity recorded.',
      detail: '',
      generatedAt: new Date().toISOString(),
      locale,
      provider: summaryProvider,
    };
    await writeCachedReport(empty);
    return empty;
  }

  const promptData = buildPromptData(sessions);
  const response = await callSummaryCli(summaryProvider, promptData, SUMMARY_PROMPT(date, locale));
  const { brief, detail } = parseSummaryResponse(response);

  const report: IDailyReportDay = {
    date,
    brief,
    detail,
    generatedAt: new Date().toISOString(),
    locale,
    provider: summaryProvider,
  };

  await writeCachedReport(report);
  return report;
};

export const readCachedReport = async (date: string): Promise<IDailyReportDay | null> => {
  try {
    const content = await fs.readFile(path.join(CACHE_DIR, `${date}.json`), 'utf-8');
    const data = JSON.parse(content) as IDailyReportDay;
    return data.date && data.brief ? data : null;
  } catch {
    return null;
  }
};

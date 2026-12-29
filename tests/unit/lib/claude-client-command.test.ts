import { execFileSync } from 'child_process';
import { describe, expect, it } from 'vitest';
import { buildClaudeLaunchCommand, quoteForShell } from '@/lib/providers/claude/client';

describe('the name in the command', () => {
  it.each(["it's", 'C:\\', 'a\\\\b', "\\'", '$(x) `y` "z" !1 ; &', 'שלום 👨‍👩‍👧'])('comes through a shell as it is: %s', (name) => {
    expect(execFileSync('sh', ['-c', `printf %s ${quoteForShell(name)}`], { encoding: 'utf-8' })).toBe(name);
  });

  it('never leaves a backslash inside the quotes, where fish would read it as an escape', () => {
    expect(quoteForShell('C:\\')).toBe("'C:'\\\\''");
  });

  it('is passed to Remote Control too, which never takes what follows for its name', () => {
    expect(buildClaudeLaunchCommand({ name: 'a b', hasRemoteControl: true })).toContain("--name 'a b' --remote-control 'a b' --settings");
    expect(buildClaudeLaunchCommand({ hasRemoteControl: true })).toContain('claude --remote-control --settings');
    expect(buildClaudeLaunchCommand({})).not.toContain('--remote-control');
  });

  it('is only there if there is one', () => {
    expect(buildClaudeLaunchCommand({ resumeSessionId: 'id', name: 'a b' })).toContain("--resume id --name 'a b' --settings");
    expect(buildClaudeLaunchCommand({ resumeSessionId: 'id' })).not.toContain('--name');
  });
});

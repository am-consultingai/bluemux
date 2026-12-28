import { acquireLock } from '@/lib/lock';

// Waits for a signal so all contenders race for the lock at the same moment, then stays alive so the
// winner remains a live holder until stdin closes.
process.stdin.once('data', async () => {
  await acquireLock(1);
  process.stdout.write('acquired\n');
});
process.stdin.on('end', () => process.exit(0));
process.stdout.write('ready\n');

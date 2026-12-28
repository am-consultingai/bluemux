import { expect, it } from 'vitest';
import { isWebUrl, toOwnUrl } from '@/lib/safe-url';

const OWN = 'http://localhost:28022';

it.each([
  ['/reports?x=1#y', `${OWN}/reports?x=1#y`],
  [`${OWN}/stats`, `${OWN}/stats`],
  ['//evil.com', '/'],
  ['/\\evil.com', '/'],
  ['https://evil.com/', '/'],
  ['http://localhost:3000/', '/'],
  ['javascript:alert(1)', '/'],
  [' java\nscript:alert(1)', '/'],
  ['data:text/html,x', '/'],
  [undefined, `${OWN}/`],
  [['/a', 'javascript:alert(1)'], `${OWN}/`],
])('goes from %o to %s', (value, expected) => {
  expect(toOwnUrl(value, OWN)).toBe(expected);
});

it('stays on our server for a path with two slashes', () => {
  expect(new URL(toOwnUrl(`${OWN}//evil.com`, OWN), OWN).origin).toBe(OWN);
});

it.each([
  ['https://example.com', true], ['http://localhost:3000', true], ['HTTPS://EXAMPLE.COM', true],
  ['javascript:alert(1)', false], [' javascript:alert(1)', false], ['data:text/html,x', false], ['blob:http://localhost/x', false], ['example.com', false], ['', false],
])('shows %s in the web browser: %s', (value, expected) => {
  expect(isWebUrl(value)).toBe(expected);
});

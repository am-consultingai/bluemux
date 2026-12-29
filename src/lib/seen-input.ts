const MODIFIERS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'AltGraph']);

/** Whether this click or key shows that the user is there. Alt alone doesn't: it can be the start of leaving with Alt+Tab. */
export const isSeenInput = (event: { type: string; key?: string }): boolean =>
  document.hasFocus() && !(event.type === 'keydown' && MODIFIERS.has(event.key ?? ''));

export type TOpenAction =
  /** In its default app. */
  | 'open'
  | 'editor'
  /** Selected in the file manager, or for a folder: opened there. */
  | 'show'
  /** It exists, but its path can't safely be handed to Windows. */
  | 'blocked';

export interface IFileCheck {
  path: string;
  action: TOpenAction;
}

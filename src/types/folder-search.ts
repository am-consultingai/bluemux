export interface IFolderSearch {
  /** The typed text itself is a folder. */
  exists: boolean;
  /** Folders that begin with what was typed last, without their path. */
  folders: string[];
  hasMore: boolean;
  /** The longest beginning that all matches share, or null without a match. */
  completion: string | null;
  isUnreachable?: boolean;
}

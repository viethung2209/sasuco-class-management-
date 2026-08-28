/** `message` is Vietnamese and ready to display without further formatting. */
export type Issue = { code: string; message: string };

export type DomainResult = { ok: true } | { ok: false; issues: Issue[] };

export const OK: DomainResult = { ok: true };

export function fail(...issues: Issue[]): DomainResult {
  return { ok: false, issues };
}

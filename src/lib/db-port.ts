/** The only database surface the job modules need, so tests can pass their own. */
export type Db = {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
};

export interface Student {
  usn: string;
  name: string;
  section: string;
}

export interface Subject {
  code: string;
  name: string;
  internal: number;
  external: number;
  total: number;
  result: string;
  passed: boolean;
}

export interface StudentResult {
  usn: string;
  name: string;
  section: string;
  semester?: string;
  sgpa: number;
  result: 'PASS' | 'FAIL';
  subjects: Subject[];
  fetchedAt: string;
}

export type FetchStatus = 'idle' | 'fetching' | 'done' | 'error' | 'retrying';

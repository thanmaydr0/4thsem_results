import { calculateSgpa } from './utils';
import type { StudentResult, Subject } from './types';
import { findStudentSection, SECTION_DATA } from './usn_data';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables.');
}

export interface FetchError {
  type: 'captcha' | 'rate_limit' | 'network' | 'unknown';
  message: string;
}

export interface FetchResultOptions {
  resultUrl?: string;
  studentName?: string;
  semester?: string;
}

/**
 * Fetches the result for a given USN via the Supabase Edge Function.
 * This is the raw, single-attempt fetch. Use fetchResultWithRetry for production calls.
 */
export async function fetchResult(usn: string, options: Pick<FetchResultOptions, 'resultUrl'> = {}) {
  const functionUrl = `${SUPABASE_URL}/functions/v1/vtu-result`;
  const body: Record<string, string> = { usn };

  if (options.resultUrl?.trim()) {
    body.resultUrl = options.resultUrl.trim();
  }

  try {
    const response = await fetch(functionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Request failed with status ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error(`Error calling vtu-result edge function for USN ${usn}:`, error);
    throw error;
  }
}

/**
 * Classifies an error message into a FetchError type for retry logic.
 */
function classifyError(message: string): FetchError {
  const msg = message.toLowerCase();
  if (msg.includes('captcha')) {
    return { type: 'captcha', message };
  }
  if (msg.includes('rate') || msg.includes('limit') || msg.includes('too many') || msg.includes('429') || msg.includes('blocked')) {
    return { type: 'rate_limit', message };
  }
  if (msg.includes('fetch') || msg.includes('network') || msg.includes('timeout') || msg.includes('failed to fetch')) {
    return { type: 'network', message };
  }
  return { type: 'unknown', message };
}

/**
 * Callback for retry status updates. Lets the UI show what's happening.
 */
export interface RetryStatusCallback {
  (status: 'fetching' | 'retrying', detail?: string): void;
}

/**
 * Fetches a result with automatic retry logic:
 * - Captcha failure: retry after 2s (server-side captcha solving, just needs another attempt)
 * - Rate limit: wait 60s then retry
 * - Network error / unknown error: wait 60s then retry
 *
 * Loops indefinitely until success. Use an AbortSignal to cancel.
 *
 * Returns a structured StudentResult on success.
 */
export async function fetchResultWithRetry(
  usn: string,
  section: string,
  onStatus?: RetryStatusCallback,
  signal?: AbortSignal,
  options: FetchResultOptions = {}
): Promise<StudentResult> {
  while (true) {
    // Check for cancellation before each attempt
    if (signal?.aborted) {
      throw new DOMException('Fetch aborted', 'AbortError');
    }

    onStatus?.('fetching');

    try {
      const data = await fetchResult(usn, { resultUrl: options.resultUrl });

      if (data.ok && data.summary) {
        const subjects: Subject[] = (data.summary.subjects || []).map((s: any) => ({
          code: s.code || '',
          name: s.name || '',
          internal: s.internal ?? 0,
          external: s.external ?? 0,
          total: s.total ?? 0,
          result: s.result || '',
          passed: s.passed === undefined
            ? !['F', 'FAIL', 'FAILED'].includes(String(s.result || '').trim().toUpperCase())
            : !!s.passed,
        }));

        const sgpa = calculateSgpa(subjects, data.summary.sgpa);

        let name = data.summary.name || options.studentName;
        if (!name) {
          // Look up in SECTION_DATA
          for (const sec in SECTION_DATA) {
            const student = SECTION_DATA[sec as keyof typeof SECTION_DATA].find(s => s.usn === usn);
            if (student) {
              name = student.name;
              break;
            }
          }
        }

        return {
          usn: data.summary.usn || usn,
          name: name || 'Unknown Student',
          section: section || findStudentSection(data.summary.usn || usn, name),
          semester: data.summary.semester || options.semester,
          sgpa,
          result: data.summary.result === 'PASS' ? 'PASS' : 'FAIL',
          subjects,
          fetchedAt: new Date().toISOString(),
        };
      }

      // data.ok was false — classify the error from the response message
      const classified = classifyError(data.message || '');

      if (classified.type === 'captcha') {
        onStatus?.('retrying', 'Captcha failed, retrying in 2s…');
        await delay(2000, signal);
      } else if (classified.type === 'rate_limit') {
        onStatus?.('retrying', 'Rate limited, waiting 80s…');
        await delay(80000, signal);
      } else {
        onStatus?.('retrying', `${classified.message}. Retrying in 80s…`);
        await delay(80000, signal);
      }
    } catch (err: any) {
      // Re-throw abort errors immediately
      if (err.name === 'AbortError') throw err;

      const classified = classifyError(err.message || '');

      if (classified.type === 'network') {
        onStatus?.('retrying', 'Network error. Retrying in 80s…');
      } else {
        onStatus?.('retrying', `${err.message}. Retrying in 80s…`);
      }
      await delay(80000, signal);
    }
  }
}

/**
 * Cancellable delay. Rejects with AbortError if the signal fires.
 */
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Delay aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Delay aborted', 'AbortError'));
    }, { once: true });
  });
}

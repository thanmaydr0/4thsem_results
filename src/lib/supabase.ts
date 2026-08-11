import { createClient } from '@supabase/supabase-js';
import type { StudentResult } from './types';
import { findStudentSection } from './usn_data';
import { calculateSgpa } from './utils';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase URL or Anon Key is missing. Database features will not work.');
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder'
);

export async function saveResults(results: StudentResult[]): Promise<void> {
  const payload = results.map(r => ({
    usn: r.usn,
    name: r.name,
    section: r.section,
    sgpa: r.sgpa,
    overall_result: r.result,
    subjects: r.subjects,
    fetched_at: r.fetchedAt || new Date().toISOString(),
  }));

  const { error } = await supabase
    .from('results')
    .upsert(payload, { onConflict: 'usn' });

  if (error) {
    console.error('Error saving results to Supabase:', error);
    throw new Error(`Failed to save results: ${error.message}`);
  }
}

export async function getResults(section?: string): Promise<StudentResult[]> {
  let query = supabase
    .from('results')
    .select('*')
    .order('sgpa', { ascending: false });

  if (section) {
    query = query.eq('section', section);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching results from Supabase:', error);
    throw new Error(`Failed to fetch results: ${error.message}`);
  }

  return (data || []).map(row => ({
    usn: row.usn,
    name: row.name,
    section: row.section || findStudentSection(row.usn, row.name),
    semester: row.semester,
    sgpa: Array.isArray(row.subjects) && row.subjects.length > 0
      ? calculateSgpa(row.subjects, row.sgpa)
      : Number(row.sgpa),
    result: row.overall_result as 'PASS' | 'FAIL',
    subjects: row.subjects || [],
    fetchedAt: row.fetched_at,
  }));
}

export async function clearAllResults(): Promise<void> {
  const { error } = await supabase
    .from('results')
    .delete()
    .neq('usn', 'INVALID');

  if (error) {
    console.error('Error clearing results from Supabase:', error);
    throw new Error(`Failed to clear results: ${error.message}`);
  }
}

export async function getStudentResult(usn: string): Promise<StudentResult | null> {
  const { data, error } = await supabase
    .from('results')
    .select('*')
    .eq('usn', usn)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // Row not found
      return null;
    }
    console.error(`Error fetching student ${usn} from Supabase:`, error);
    throw new Error(`Failed to fetch student: ${error.message}`);
  }

  if (!data) return null;

  return {
    usn: data.usn,
    name: data.name,
    section: data.section || findStudentSection(data.usn, data.name),
    semester: data.semester,
    sgpa: Array.isArray(data.subjects) && data.subjects.length > 0
      ? calculateSgpa(data.subjects, data.sgpa)
      : Number(data.sgpa),
    result: data.overall_result as 'PASS' | 'FAIL',
    subjects: data.subjects || [],
    fetchedAt: data.fetched_at,
  };
}

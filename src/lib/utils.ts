import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { CREDIT_MAP, TOTAL_CREDITS, SUBJECT_CODES, GRADE_SCALE } from "./constants"
import type { StudentResult } from "./types"
import * as XLSX from 'xlsx';
import { findStudentSection } from './usn_data';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export async function runWithConcurrency<T>(
  tasks: (() => Promise<T>)[],
  limit: number
): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  const executing = new Set<Promise<void>>();

  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    const p = task().then((res) => {
      results[i] = res;
    });
    
    executing.add(p);
    p.finally(() => executing.delete(p));

    if (executing.size >= limit) {
      await Promise.race(executing);
    }
  }

  await Promise.all(executing);
  return results;
}

export function calculate4thSemSgpa(subjects: any[]): number {
  if (!subjects || !Array.isArray(subjects)) return 0;

  const hasFailedSubject = subjects.some((subject) => {
    const subjectResult = String(subject?.result ?? '').trim().toUpperCase();
    return subject?.passed === false || ['F', 'FAIL', 'FAILED'].includes(subjectResult);
  });

  if (hasFailedSubject) return 0;

  let totalCreditPoints = 0;

  for (const subject of subjects) {
    const credits = CREDIT_MAP[subject.code?.toUpperCase()];
    if (credits === undefined) continue;

    if (!subject.passed || subject.total === null) {
      continue; 
    }

    const total = subject.total;
    let gradePoint = 0;

    for (const scale of GRADE_SCALE) {
      if (total >= scale.min) {
        gradePoint = scale.gradePoint;
        break;
      }
    }

    totalCreditPoints += gradePoint * credits;
  }
  
  return Number((totalCreditPoints / TOTAL_CREDITS).toFixed(2));
}

export function calculateSgpa(subjects: any[], officialSgpa?: string | number | null): number {
  const parsedOfficial = Number(officialSgpa);
  if (Number.isFinite(parsedOfficial) && parsedOfficial >= 0) {
    return Number(parsedOfficial.toFixed(2));
  }

  if (!subjects || !Array.isArray(subjects) || subjects.length === 0) return 0;

  const hasFailedSubject = subjects.some((subject) => {
    const subjectResult = String(subject?.result ?? '').trim().toUpperCase();
    return subject?.passed === false || ['F', 'FAIL', 'FAILED'].includes(subjectResult);
  });

  if (hasFailedSubject) return 0;

  const subjectsWithTotals = subjects.filter((subject) => subject?.passed !== false && subject?.total !== null && subject?.total !== undefined);
  if (subjectsWithTotals.length === 0) return 0;

  let weightedCreditPoints = 0;
  let knownCredits = 0;

  for (const subject of subjectsWithTotals) {
    const code = String(subject.code || '').toUpperCase();
    const credits = CREDIT_MAP[code];
    if (credits === undefined) continue;

    const gradePoint = gradePointForTotal(Number(subject.total));
    weightedCreditPoints += gradePoint * credits;
    knownCredits += credits;
  }

  if (knownCredits > 0) {
    return Number((weightedCreditPoints / knownCredits).toFixed(2));
  }

  const totalGradePoints = subjectsWithTotals.reduce((sum, subject) => {
    return sum + gradePointForTotal(Number(subject.total));
  }, 0);

  return Number((totalGradePoints / subjectsWithTotals.length).toFixed(2));
}

function gradePointForTotal(total: number): number {
  if (!Number.isFinite(total)) return 0;

  for (const scale of GRADE_SCALE) {
    if (total >= scale.min) {
      return scale.gradePoint;
    }
  }

  return 0;
}

export function exportResultsToExcel(results: StudentResult[], filename: string) {
  const wb = XLSX.utils.book_new();

  const normalizeSection = (section: string | undefined | null) =>
    String(section ?? '')
      .trim()
      .toUpperCase()
      .replace(/^SECTION\s+|^SEC\s+/, '');

  const subjectCodes = getSubjectCodesForResults(results);

  const generateSheetData = (sectionResults: StudentResult[]) => {
    const subjectHeaders = subjectCodes.flatMap(code => [
      `${code}_Int`, `${code}_Ext`, `${code}_Total`, `${code}_Result`
    ]);
    const headers = ['USN', 'Name', 'Section', 'Semester', 'SGPA', 'Status', ...subjectHeaders];

    const rows = sectionResults.map(s => {
      const subjectCells = subjectCodes.flatMap(code => {
        const sub = s.subjects.find((x) => x.code?.toUpperCase() === code);
        if (sub) {
          return [
            sub.internal ?? '',
            sub.external ?? '',
            sub.total ?? '',
            sub.result || ''
          ];
        }
        return ['', '', '', ''];
      });

      return [
        s.usn,
        s.name,
        s.section || '',
        s.semester || '',
        Number(s.sgpa?.toFixed(2) ?? 0),
        s.result || '',
        ...subjectCells
      ];
    });

    return [headers, ...rows];
  };

  const sections = Array.from(new Set(results.map((r) => normalizeSection(r.section) || findStudentSection(r.usn, r.name)).filter(Boolean))).sort();
  const sheetSections = sections.length > 0 ? sections : ['All'];

  for (const sec of sheetSections) {
    const secData = results.filter((r) => {
      const resolvedSection = normalizeSection(r.section) || findStudentSection(r.usn, r.name);
      return sec === 'All' || resolvedSection === sec;
    });
    const wsData = generateSheetData(secData);
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, sec === 'All' ? 'Results' : `Section ${sec}`.slice(0, 31));
  }

  XLSX.writeFile(wb, filename.replace('.csv', '.xlsx'));
}

export function getSubjectCodesForResults(results: StudentResult[]): string[] {
  const codes = new Set<string>();

  for (const result of results) {
    for (const subject of result.subjects || []) {
      const code = subject.code?.trim().toUpperCase();
      if (code) codes.add(code);
    }
  }

  return Array.from(codes).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export function computeClassStats(results: StudentResult[]) {
  if (results.length === 0) return { total: 0, averageSgpa: 0, passRate: 0, topper: null };

  const passed = results.filter(r => r.result === 'PASS');
  const sgpaResults = results.filter((student) => !(student.result === 'FAIL' && student.sgpa === 0));
  const totalSgpa = sgpaResults.reduce((acc, curr) => acc + curr.sgpa, 0);
  const topStudent = results.reduce((prev, current) => (prev && prev.sgpa > current.sgpa) ? prev : current, results[0] || null);

  return {
    total: results.length,
    averageSgpa: sgpaResults.length > 0
      ? Number((totalSgpa / sgpaResults.length).toFixed(2))
      : 0,
    passRate: Number(((passed.length / results.length) * 100).toFixed(1)),
    topper: topStudent
  };
}

export function computeSubjectStats(results: StudentResult[]) {
  const stats: Record<string, { totalScore: number; count: number; passCount: number; average: number; passRate: number }> = {};
  
  SUBJECT_CODES.forEach(code => {
    stats[code] = { totalScore: 0, count: 0, passCount: 0, average: 0, passRate: 0 };
  });

  for (const r of results) {
    for (const sub of r.subjects) {
      const code = sub.code?.toUpperCase();
      if (stats[code] && sub.total !== null) {
        stats[code].totalScore += sub.total;
        stats[code].count += 1;
        if (sub.passed) {
          stats[code].passCount += 1;
        }
      }
    }
  }

  for (const code of SUBJECT_CODES) {
    if (stats[code].count > 0) {
      stats[code].average = Number((stats[code].totalScore / stats[code].count).toFixed(2));
      stats[code].passRate = Number(((stats[code].passCount / stats[code].count) * 100).toFixed(1));
    }
  }

  return stats;
}

export function computeGradeDistribution(results: StudentResult[]) {
  const distribution: Record<string, number> = { 'O': 0, 'A+': 0, 'A': 0, 'B+': 0, 'B': 0, 'C': 0, 'P': 0, 'F': 0 };

  for (const r of results) {
    for (const sub of r.subjects) {
      const grade = sub.result; 
      if (grade && distribution[grade] !== undefined) {
        distribution[grade] += 1;
      }
    }
  }

  return distribution;
}

export function computeSgpaDistribution(results: StudentResult[]) {
  const buckets = {
    '0-4': 0,
    '4-5': 0,
    '5-6': 0,
    '6-7': 0,
    '7-8': 0,
    '8-9': 0,
    '9-10': 0
  };

  for (const r of results) {
    const sgpa = r.sgpa;
    if (sgpa < 4) buckets['0-4']++;
    else if (sgpa < 5) buckets['4-5']++;
    else if (sgpa < 6) buckets['5-6']++;
    else if (sgpa < 7) buckets['6-7']++;
    else if (sgpa < 8) buckets['7-8']++;
    else if (sgpa < 9) buckets['8-9']++;
    else buckets['9-10']++;
  }

  return Object.entries(buckets).map(([range, count]) => ({ range, count }));
}

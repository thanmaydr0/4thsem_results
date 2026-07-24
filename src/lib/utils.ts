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

export function exportResultsToExcel(results: StudentResult[], filename: string) {
  const wb = XLSX.utils.book_new();

  const normalizeSection = (section: string | undefined | null) =>
    String(section ?? '')
      .trim()
      .toUpperCase()
      .replace(/^SECTION\s+|^SEC\s+/, '');

  const generateSheetData = (sectionResults: StudentResult[]) => {
    const subjectHeaders = SUBJECT_CODES.flatMap(code => [
      `${code}_Int`, `${code}_Ext`, `${code}_Total`, `${code}_Result`
    ]);
    const headers = ['USN', 'Name', 'SGPA', 'Status', ...subjectHeaders];

    const rows = sectionResults.map(s => {
      const subjectCells = SUBJECT_CODES.flatMap(code => {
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
        Number(s.sgpa?.toFixed(2) ?? 0),
        s.result || '',
        ...subjectCells
      ];
    });

    return [headers, ...rows];
  };

  // Always create all three section tabs, even when a section has no
  // matching rows in the current export/filter.
  for (const sec of ['A', 'B', 'C']) {
    const secData = results.filter((r) => {
      const resolvedSection = normalizeSection(r.section) || findStudentSection(r.usn, r.name);
      return resolvedSection === sec;
    });
    const wsData = generateSheetData(secData);
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, `Section ${sec}`);
  }

  XLSX.writeFile(wb, filename.replace('.csv', '.xlsx'));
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

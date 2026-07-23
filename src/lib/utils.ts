import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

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

  const creditMap: Record<string, number> = {
    'BCS401': 3,
    'BAD402': 4,
    'BCS403': 4,
    'BCSL404': 1,
    'BBOC407': 2,
    'BUHK408': 1,
    'BMUK459': 0,
    'BCS405A': 3,
    'BDSL456C': 1,
  };

  let totalCreditPoints = 0;
  let totalCredits = 19; // Hardcoded based on user requirements

  for (const subject of subjects) {
    const credits = creditMap[subject.code?.toUpperCase()];
    if (credits === undefined) continue;

    if (!subject.passed || subject.total === null) {
      // Failed or absent means 0 grade points
      continue; 
    }

    const total = subject.total;
    let gradePoint = 0;

    if (total >= 90) gradePoint = 10;
    else if (total >= 80) gradePoint = 9;
    else if (total >= 70) gradePoint = 8;
    else if (total >= 60) gradePoint = 7;
    else if (total >= 55) gradePoint = 6;
    else if (total >= 50) gradePoint = 5;
    else if (total >= 40) gradePoint = 4;
    else gradePoint = 0;

    totalCreditPoints += gradePoint * credits;
  }
  
  return Number((totalCreditPoints / totalCredits).toFixed(2));
}

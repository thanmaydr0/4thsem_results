import { calculate4thSemSgpa } from "./src/lib/utils.ts";

const sampleSubjects = [
  { code: 'BCS401', total: 85, passed: true },
  { code: 'BAD402', total: 72, passed: true },
  { code: 'BCS403', total: 91, passed: true },
  { code: 'BCSL404', total: 60, passed: true },
  { code: 'BBOC407', total: 45, passed: true },
  { code: 'BUHK408', total: 80, passed: true },
  { code: 'BMUK459', total: 95, passed: true },
  { code: 'BYOK459', total: 95, passed: true },
  { code: 'BCS405A', total: 77, passed: true },
  { code: 'BDSL456C', total: 56, passed: true }
];

console.log("Pre-refactor SGPA:", calculate4thSemSgpa(sampleSubjects));

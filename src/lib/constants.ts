export const CREDIT_MAP: Record<string, number> = {
  'BCS401': 3,
  'BAD402': 4,
  'BCS403': 4,
  'BCSL404': 1,
  'BBOC407': 2,
  'BUHK408': 1,
  'BMUK459': 0,
  'BPEK459': 0,
  'BNSK459': 0,
  'BYOK459': 0,
  'BCS405A': 3,
  'BDSL456C': 1,
};

export const TOTAL_CREDITS = 19;

export const SUBJECT_CODES = [
  'BCS401',
  'BAD402',
  'BCS403',
  'BCSL404',
  'BBOC407',
  'BUHK408',
  'BMUK459',
  'BPEK459',
  'BNSK459',
  'BYOK459',
  'BCS405A',
  'BDSL456C'
];

export const SUBJECT_NAMES: Record<string, string> = {
  'BCS401': 'Analysis & Design of Algorithms',
  'BAD402': 'Artificial Intelligence',
  'BCS403': 'Database Management Systems',
  'BCSL404': 'Analysis & Design of Algorithms Lab',
  'BBOC407': 'Biology for Computer Engineers',
  'BUHK408': 'Universal Human Values Course',
  'BMUK459': 'Music',
  'BPEK459': 'Physical Education',
  'BNSK459': 'National Service Scheme',
  'BYOK459': 'Yoga',
  'BCS405A': 'Discrete Mathematical Structures',
  'BDSL456C': 'MERN',
};

export const GRADE_SCALE = [
  { min: 90, gradePoint: 10 },
  { min: 80, gradePoint: 9 },
  { min: 70, gradePoint: 8 },
  { min: 60, gradePoint: 7 },
  { min: 55, gradePoint: 6 },
  { min: 50, gradePoint: 5 },
  { min: 40, gradePoint: 4 },
  { min: 0, gradePoint: 0 }
];


import type { Teacher, Student, Class, SalaryGrade, Notification, User, TimetableEntry } from './types';

// This file is now primarily for seeding data or for structure reference.
// The app should rely on Firestore for live data.

export const mockUser: User = {
  id: 'user-admin-01',
  name: 'Admin User',
  email: 'admin@zukko.uz',
  avatarUrl: 'https://placehold.co/100x100.png',
  role: 'admin',
};

export const mockSalaryGrades: SalaryGrade[] = [
  { id: 'sg-1', level: 1, name: '1-daraja', rate: 25000 },
  { id: 'sg-2', level: 2, name: '2-daraja', rate: 35000 },
  { id: 'sg-3', level: 3, name: 'Mutaxassis', rate: 45000 },
  { id: 'sg-4', level: 4, name: 'Oliy daraja', rate: 55000 },
];

export const mockTeachers: Teacher[] = [
  {
    id: 't-01',
    firstName: 'Olim',
    lastName: 'Tursunov',
    email: 'olim.t@example.com',
    dateOfBirth: '1985-04-12',
    phoneNumbers: ['+998901234567'],
    subject: 'Mathematics',
    department: 'Aniq fanlar',
    hireDate: '2018-08-20',
    salaryGradeId: 'sg-4',
    avatarUrl: 'https://placehold.co/100x100/EBF4FF/849dff?text=OT',
  },
  {
    id: 't-02',
    firstName: 'Dilfuza',
    lastName: 'Nuriddinova',
    email: 'dilfuza.n@example.com',
    dateOfBirth: '1990-11-25',
    phoneNumbers: ['+998931112233'],
    subject: 'Russian Language',
    department: 'Chet tillari',
    hireDate: '2020-09-01',
    salaryGradeId: 'sg-3',
    avatarUrl: 'https://placehold.co/100x100/EBF4FF/849dff?text=DN',
  },
  // ... other teachers
];

export const mockClasses: Class[] = [
  { id: 'c-1a', name: '1-A', teacherId: 't-02' },
  { id: 'c-1b', name: '1-B', teacherId: 't-03' },
  { id: 'c-5c', name: '5-C', teacherId: 't-01' },
  { id: 'c-8b', name: '8-B', teacherId: 't-05' },
  { id: 'c-9a', name: '9-A', teacherId: 't-07' },
];

const generateStudentsForClass = (classId: string, count: number, namePrefix: string) => {
    return Array.from({ length: count }, (_, i) => ({
    id: `s-${classId}-${i + 1}`,
    firstName: `${namePrefix}Student${i + 1}`,
    lastName: `Family${i + 1}`,
    classId: classId,
    dateOfBirth: '01.01.2010',
    admissionDate: '2017-09-01',
    fatherName: `Father ${namePrefix}${i+1}`,
    motherName: `Mother ${namePrefix}${i+1}`,
    phoneNumbers: [`+9989012345${i < 10 ? '0' : ''}${i}`],
    avatarUrl: `https://placehold.co/100x100/f0f8ff/849dff?text=${namePrefix}${i+1}`,
    parentEmail: `parent.${namePrefix.toLowerCase()}${i+1}@example.com`,
  }));
}

export const mockStudents: Student[] = [
  ...generateStudentsForClass('c-1a', 20, 'A'),
  ...generateStudentsForClass('c-1b', 18, 'B'),
  ...generateStudentsForClass('c-5c', 22, 'C'),
  ...generateStudentsForClass('c-8b', 24, 'D'),
  ...generateStudentsForClass('c-9a', 19, 'E'),
];


export const mockNotifications: Notification[] = [
    {
        id: 'n-01',
        title: 'Attendance Review Request',
        description: 'Teacher D. Nuriddinova marked a student absent with reason: "Student not in class". AI analysis suggests this is a normal entry.',
        createdAt: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
        read: false,
        type: 'request'
    },
    {
        id: 'n-02',
        title: 'Payroll Ready',
        description: 'Monthly payroll for May 2024 has been calculated and is ready for disbursement.',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        read: true,
        type: 'info'
    },
    {
        id: 'n-03',
        title: 'AI Flagged Attendance',
        description: 'Teacher O. Tursunov marked a student absent with reason: "Teacher not present". This may be an error. Please review.',
        createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
        read: false,
        type: 'alert'
    }
]

const timetable_5C: Omit<TimetableEntry, 'id' | 'classId'>[] = [
  { day: 'Monday', period: 1, subject: 'Mathematics', teacherId: 't-01' },
  { day: 'Monday', period: 2, subject: 'English Language', teacherId: 't-03' },
  { day: 'Monday', period: 3, subject: 'History', teacherId: 't-07' },
  { day: 'Monday', period: 4, subject: 'Biology', teacherId: 't-06' },
  { day: 'Monday', period: 5, subject: 'Russian Language', teacherId: 't-02' },
  
  { day: 'Tuesday', period: 1, subject: 'Physics', teacherId: 't-04' },
  { day: 'Tuesday', period: 2, subject: 'Mathematics', teacherId: 't-01' },
  { day: 'Tuesday', period: 3, subject: 'English Language', teacherId: 't-03' },
  { day: 'Tuesday', period: 4, subject: 'Informatics', teacherId: 't-05' },

  { day: 'Wednesday', period: 1, subject: 'Chemistry', teacherId: 't-08' },
  { day: 'Wednesday', period: 2, subject: 'History', teacherId: 't-07' },
  { day: 'Wednesday', period: 3, subject: 'Mathematics', teacherId: 't-01' },
  { day: 'Wednesday', period: 4, subject: 'Russian Language', teacherId: 't-02' },
  { day: 'Wednesday', period: 5, subject: 'Physics', teacherId: 't-04' },
  
  { day: 'Thursday', period: 1, subject: 'Biology', teacherId: 't-06' },
  { day: 'Thursday', period: 2, subject: 'English Language', teacherId: 't-03' },
  { day: 'Thursday', period: 3, subject: 'Mathematics', teacherId: 't-01' },
  { day: 'Thursday', period: 4, subject: 'Informatics', teacherId: 't-05' },

  { day: 'Friday', period: 1, subject: 'History', teacherId: 't-07' },
  { day: 'Friday', period: 2, subject: 'Russian Language', teacherId: 't-02' },
  { day: 'Friday', period: 3, subject: 'Chemistry', teacherId: 't-08' },
  { day: 'Friday', period: 4, subject: 'Mathematics', teacherId: 't-01' },
  { day: 'Friday', period: 5, subject: 'English Language', teacherId: 't-03' },
];

const timetable_8B: Omit<TimetableEntry, 'id' | 'classId'>[] = [
  { day: 'Monday', period: 1, subject: 'Informatics', teacherId: 't-05' },
  { day: 'Monday', period: 2, subject: 'Physics', teacherId: 't-04' },
  { day: 'Monday', period: 3, subject: 'Chemistry', teacherId: 't-08' },
  { day: 'Monday', period: 4, subject: 'Mathematics', teacherId: 't-01' },
  
  { day: 'Tuesday', period: 2, subject: 'English Language', teacherId: 't-03' },
  { day: 'Tuesday', period: 3, subject: 'History', teacherId: 't-07' },
  { day: 'Tuesday', period: 4, subject: 'Biology', teacherId: 't-06' },

  { day: 'Wednesday', period: 1, subject: 'Mathematics', teacherId: 't-01' },
  { day: 'Wednesday', period: 2, subject: 'Informatics', teacherId: 't-05' },
  { day: 'Wednesday', period: 3, subject: 'Russian Language', teacherId: 't-02' },
  
  { day: 'Thursday', period: 1, subject: 'Physics', teacherId: 't-04' },
  { day: 'Thursday', period: 2, subject: 'Chemistry', teacherId: 't-08' },
  { day: 'Thursday', period: 3, subject: 'English Language', teacherId: 't-03' },
  
  { day: 'Friday', period: 1, subject: 'Mathematics', teacherId: 't-01' },
  { day: 'Friday', period: 2, subject: 'Informatics', teacherId: 't-05' },
  { day: 'Friday', period: 3, subject: 'History', teacherId: 't-07' },
];

const createTimetableForClass = (classId: string, template: Omit<TimetableEntry, 'id' | 'classId'>[]): TimetableEntry[] => {
    return template.map((entry, index) => ({
        ...entry,
        id: `tt-${classId}-${index}`,
        classId,
    }));
}

export const mockTimetable: TimetableEntry[] = [
  ...createTimetableForClass('c-5c', timetable_5C),
  ...createTimetableForClass('c-8b', timetable_8B),
  // Add timetables for other classes if needed
];

import type { Teacher, Student, Class, SalaryGrade, Notification, User, TimetableEntry } from './types';

export const mockUser: User = {
  id: 'user-admin-01',
  name: 'Admin User',
  email: 'admin@zukko.uz',
  avatarUrl: 'https://placehold.co/100x100.png',
  role: 'admin',
};

export const mockSalaryGrades: SalaryGrade[] = [
  { id: 'sg-1', level: 1, name: '1-daraja', rate: 1400 },
  { id: 'sg-2', level: 2, name: '2-daraja', rate: 2300 },
  { id: 'sg-3', level: 3, name: '3-daraja', rate: 2800 },
];

export const mockTeachers: Teacher[] = [
  {
    id: 't-01',
    firstName: 'Olim',
    lastName: 'Tursunov',
    dateOfBirth: '1985-04-12',
    phoneNumbers: ['+998901234567', '+998917654321'],
    subject: 'Mathematics',
    department: 'Aniq fanlar',
    hireDate: '2018-08-20',
    salaryGradeId: 'sg-3',
    avatarUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: 't-02',
    firstName: 'Dilfuza',
    lastName: 'Nuriddinova',
    dateOfBirth: '1990-11-25',
    phoneNumbers: ['+998931112233'],
    subject: 'Russian Language',
    department: 'Chet tillari',
    hireDate: '2020-09-01',
    salaryGradeId: 'sg-2',
    avatarUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: 't-03',
    firstName: 'Bahodir',
    lastName: 'Usmonov',
    dateOfBirth: '1988-07-19',
    phoneNumbers: ['+998944445566'],
    subject: 'English Language',
    department: 'Chet tillari',
    hireDate: '2019-01-15',
    salaryGradeId: 'sg-3',
    avatarUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: 't-04',
    firstName: 'Sarvinoz',
    lastName: 'Alieva',
    dateOfBirth: '1992-02-02',
    phoneNumbers: ['+998978889900'],
    subject: 'Physics',
    department: 'Tabiiy fanlar',
    hireDate: '2021-08-23',
    salaryGradeId: 'sg-2',
    avatarUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: 't-05',
    firstName: 'Aziz',
    lastName: 'Karimov',
    dateOfBirth: '1991-09-30',
    phoneNumbers: ['+998991239876'],
    subject: 'Informatics',
    department: 'IT',
    hireDate: '2017-02-10',
    salaryGradeId: 'sg-3',
    avatarUrl: 'https://placehold.co/100x100.png',
  },
];

export const mockClasses: Class[] = [
  { id: 'c-1a', name: '1-A', teacherId: 't-01' },
  { id: 'c-1b', name: '1-B', teacherId: 't-02' },
  { id: 'c-2a', name: '2-A', teacherId: 't-03' },
  { id: 'c-5c', name: '5-C', teacherId: 't-01' },
  { id: 'c-8b', name: '8-B', teacherId: 't-05' },
];

export const mockStudents: Student[] = [
  ...Array.from({ length: 20 }, (_, i) => ({
    id: `s-1a-${i + 1}`,
    firstName: `StudentA${i + 1}`,
    lastName: `FamilyA${i + 1}`,
    classId: 'c-1a',
    avatarUrl: 'https://placehold.co/100x100.png',
  })),
  ...Array.from({ length: 18 }, (_, i) => ({
    id: `s-1b-${i + 1}`,
    firstName: `StudentB${i + 1}`,
    lastName: `FamilyB${i + 1}`,
    classId: 'c-1b',
    avatarUrl: 'https://placehold.co/100x100.png',
  })),
  ...Array.from({ length: 22 }, (_, i) => ({
    id: `s-2a-${i + 1}`,
    firstName: `StudentC${i + 1}`,
    lastName: `FamilyC${i + 1}`,
    classId: 'c-2a',
    avatarUrl: 'https://placehold.co/100x100.png',
  })),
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

export const mockTimetable: TimetableEntry[] = [
  { id: 'tt-1', day: 'Monday', period: 1, classId: 'c-5c', subject: 'English', teacherId: 't-03' },
  { id: 'tt-2', day: 'Monday', period: 2, classId: 'c-5c', subject: 'Mathematics', teacherId: 't-01' },
  { id: 'tt-3', day: 'Monday', period: 3, classId: 'c-8b', subject: 'Physics', teacherId: 't-04' },
  { id: 'tt-4', day: 'Tuesday', period: 1, classId: 'c-8b', subject: 'Informatics', teacherId: 't-05' },
];

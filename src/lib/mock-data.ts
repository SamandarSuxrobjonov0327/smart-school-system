import type { Teacher, Student, Class, SalaryGrade, Notification, User, TimetableEntry } from './types';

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
    dateOfBirth: '1990-11-25',
    phoneNumbers: ['+998931112233'],
    subject: 'Russian Language',
    department: 'Chet tillari',
    hireDate: '2020-09-01',
    salaryGradeId: 'sg-3',
    avatarUrl: 'https://placehold.co/100x100/EBF4FF/849dff?text=DN',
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
    salaryGradeId: 'sg-4',
    avatarUrl: 'https://placehold.co/100x100/EBF4FF/849dff?text=BU',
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
    salaryGradeId: 'sg-3',
    avatarUrl: 'https://placehold.co/100x100/EBF4FF/849dff?text=SA',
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
    salaryGradeId: 'sg-4',
    avatarUrl: 'https://placehold.co/100x100/EBF4FF/849dff?text=AK',
  },
   {
    id: 't-06',
    firstName: 'Nigora',
    lastName: 'Ismoilova',
    dateOfBirth: '1989-05-15',
    phoneNumbers: ['+998912345678'],
    subject: 'Biology',
    department: 'Tabiiy fanlar',
    hireDate: '2019-08-22',
    salaryGradeId: 'sg-3',
    avatarUrl: 'https://placehold.co/100x100/EBF4FF/849dff?text=NI',
  },
  {
    id: 't-07',
    firstName: 'Rustam',
    lastName: 'Soliyev',
    dateOfBirth: '1984-12-01',
    phoneNumbers: ['+998987654321'],
    subject: 'History',
    department: 'Ijtimoiy fanlar',
    hireDate: '2017-09-01',
    salaryGradeId: 'sg-4',
    avatarUrl: 'https://placehold.co/100x100/EBF4FF/849dff?text=RS',
  },
  {
    id: 't-08',
    firstName: 'Madina',
    lastName: 'Qosimova',
    dateOfBirth: '1993-03-10',
    phoneNumbers: ['+998955556677'],
    subject: 'Chemistry',
    department: 'Tabiiy fanlar',
    hireDate: '2022-01-18',
    salaryGradeId: 'sg-2',
    avatarUrl: 'https://placehold.co/100x100/EBF4FF/849dff?text=MQ',
  },
];

export const mockClasses: Class[] = [
  { id: 'c-1a', name: '1-A', teacherId: 't-02' }, // D. Nuriddinova
  { id: 'c-1b', name: '1-B', teacherId: 't-03' }, // B. Usmonov
  { id: 'c-5c', name: '5-C', teacherId: 't-01' }, // O. Tursunov
  { id: 'c-8b', name: '8-B', teacherId: 't-05' }, // A. Karimov
  { id: 'c-9a', name: '9-A', teacherId: 't-07' }, // R. Soliyev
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

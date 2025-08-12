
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

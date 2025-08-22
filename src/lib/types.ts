

import { Timestamp } from "firebase/firestore";

export type User = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  role: 'admin' | 'teacher' | 'parent';
};

export type Teacher = {
  id:string;
  email: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string; // "yyyy-MM-dd"
  phoneNumbers: string[];
  subjects: string[];
  department: string;
  hireDate: string; // "yyyy-MM-dd"
  salaryGradeId: string;
  avatarUrl: string;
  status: 'active' | 'inactive';
  statusChangeDate?: string; // "yyyy-MM-dd"
};

export type SalaryGrade = {
  id: string;
  level: number;
  name: string;
  rate: number;
};

export type Room = {
  id: string;
  name: string;
  number: string;
};

export type Student = {
  id: string;
  classId: string;
  firstName: string;
  lastName: string;
  avatarUrl: string;
  dateOfBirth: string; // "dd.MM.yyyy"
  admissionDate: string; // "yyyy-MM-dd"
  fatherName: string;
  motherName: string;
  phoneNumbers: string[];
  address?: string;
  parentEmail?: string;
  telegramChatId?: string;
  balance?: number;
  monthlyFee?: number; // Final fee after discount
  baseFee?: number; // Fee before discount
  discountType?: 'percentage' | 'amount' | null;
  discountValue?: number;
  hasDormitory?: boolean;
  dormitoryFee?: number;
  status: 'active' | 'inactive' | 'waiting_list';
  statusChangeDate?: string; // "yyyy-MM-dd"
  
  // New fields for debt carry-over
  balanceLastUpdated?: string; // "YYYY-MM" format
  previousDebt?: number;


  // Fields for new high school system
  academicTrack?: 'abroad' | 'local' | null;
  majorSubjects?: string[];
  compulsorySubjects?: string[];
  groupIds?: string[];
  compulsoryGroupIds?: string[]; // To be removed soon

  // For flexible schedule
  isFlexSchedule?: boolean;
  individualLessons?: Array<{
    subject: string;
    teacherId: string;
    day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
    startTime: string; // "HH:mm"
    endTime: string; // "HH:mm"
  }>;
};

export type Class = {
  id: string;
  name: string;
  teacherId: string;
  masteryLevel?: number;
  level: 'primary' | 'middle' | 'high'; // 1-4, 5-8, 9-11
};

export type StudentGroup = {
    id: string;
    name: string;
    subject: string;
    teacherId: string;
    type: 'major' | 'compulsory';
    studentIds: string[];
    lessons: Array<{
        day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';
        startTime: string; // HH:mm
        endTime: string; // HH:mm
        roomId?: string;
    }>;
}

export type AttendanceRecord = {
  id: string; // Will be classId_date or groupId_date
  classId: string | null;
  groupId: string | null;
  date: string; // YYYY-MM-DD
  records: Record<string, ('present' | 'absent' | 'late')[]>; // studentId -> status[]
  saveCounts?: Record<number, number>; // period (1-based) -> count
  lastUpdated: string;
  updatedBy: string; // userId
};

export type TimetableEntry = {
  id: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';
  period: number;
  classId: string;
  subject: string;
  teacherId: string;
  roomId?: string;
};

export type Notification = {
  id: string;
  title: string;
  description: string;
  createdAt: Timestamp;
  read: boolean;
  type: 'alert' | 'info' | 'request';
  userId?: string | null; // Target user ID for this notification
  metadata?: {
    teacherId?: string;
    classId?: string;
    date?: string; // YYYY-MM-DD
    period?: number;
    subject?: string;
  };
}

export type KitchenMenu = {
    id: string; // Will be the day name, e.g., "Monday"
    day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';
    breakfast: string;
    lunch: string;
    snack: string;
    dinner: string;
}

export type KitchenDuty = {
    id: string; // e.g., 'Monday_breakfast'
    day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';
    meal: 'breakfast' | 'lunch' | 'snack' | 'dinner';
    teacherIds: string[];
}

export type Transaction = {
    id: string;
    studentId: string;
    studentName: string;
    classId: string;
    className: string;
    amount: number;
    date: string; // YYYY-MM-DD
    status: 'pending' | 'confirmed';
    paymentMethod: 'cash' | 'click' | 'transfer' | 'terminal';
    receivedBy: 'admin' | 'director';
    createdAt: Timestamp;
    type?: 'student_payment' | 'manual_salary_calculation';
}

export type Announcement = {
    id: string;
    title: string;
    message: string;
    targetRole: 'teacher' | 'parent' | 'all';
    targetUserIds: string[]; // Can be teacher UIDs or student UIDs (for parents)
    createdAt: Timestamp;
    sentBy: string; // admin UID
}

export type SchoolSettings = {
    id: 'main';
    majorSubjectFee: number;
}

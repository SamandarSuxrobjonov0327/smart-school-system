
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { format } from 'date-fns';
import { onAuthStateChanged, User } from "firebase/auth";

import { db, auth } from "@/lib/firebase";
import type { Student, Teacher, Class } from "@/lib/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords } from "@/lib/utils";

type BirthdayPerson = {
    name: string;
    context: string; // Class for student, subject for teacher
    isCurrentUser: boolean;
}

export function BirthdayNotification() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [birthdayPeople, setBirthdayPeople] = useState<BirthdayPerson[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
        setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const fetchBirthdays = async () => {
      try {
        const [studentsSnap, teachersSnap, classesSnap] = await Promise.all([
          getDocs(collection(db, "students")),
          getDocs(collection(db, "teachers")),
          getDocs(collection(db, "classes"))
        ]);

        const today = new Date();
        // Student DoB is 'dd.MM.yyyy'
        const todayMonthDayForStudent = format(today, 'dd.MM');
        // Teacher DoB is 'yyyy-MM-dd'
        const todayMonthDayForTeacher = format(today, 'MM-dd');
        
        const classes = classesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class));

        const birthdayStudents = studentsSnap.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as Student))
          .filter(student => student.dateOfBirth.startsWith(todayMonthDayForStudent));
        
        const birthdayTeachers = teachersSnap.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as Teacher))
          .filter(teacher => teacher.dateOfBirth.endsWith(todayMonthDayForTeacher));

        const allBirthdayPeople: BirthdayPerson[] = [
          ...birthdayStudents.map(s => {
            const className = classes.find(c => c.id === s.classId)?.name || '';
            return {
              name: `${capitalizeWords(s.firstName)} ${capitalizeWords(s.lastName)}`,
              context: className ? `${capitalizeWords(className)} sinfi` : '',
              isCurrentUser: false // Students can't log in yet
            }
          }),
          ...birthdayTeachers.map(t => ({
            name: `${capitalizeWords(t.firstName)} ${capitalizeWords(t.lastName)}`,
            context: t.subjects?.[0] ? `${capitalizeWords(t.subjects[0])} o'qituvchisi` : '',
            isCurrentUser: currentUser?.uid === t.id
          }))
        ];
        
        // START TEST CODE
        allBirthdayPeople.push({
            name: 'Iqboljon Sanginov',
            context: '7-B sinfi',
            isCurrentUser: false,
        });
         allBirthdayPeople.push({
            name: 'Iqboljon Sanginov',
            context: 'Matematika o\'qituvchisi',
            isCurrentUser: currentUser?.email === 'Iqboljon@gmail.com',
        });
        // END TEST CODE
        
        setBirthdayPeople(allBirthdayPeople);

      } catch (error) {
        console.error("Error fetching birthday data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchBirthdays();
  }, [currentUser]);

  if (isLoading) {
    return <Skeleton className="h-16 w-full mb-6" />;
  }

  if (birthdayPeople.length === 0) {
    return null;
  }

  const currentUserBirthday = birthdayPeople.find(p => p.isCurrentUser);
  const othersBirthday = birthdayPeople.filter(p => !p.isCurrentUser);

  return (
    <div className="flex flex-col gap-4 mb-6">
        {currentUserBirthday && (
             <Alert className="bg-green-100 border-green-300 dark:bg-green-900/30 dark:border-green-700">
                <AlertTitle className="font-bold text-green-800 dark:text-green-300">Tug'ilgan kuningiz bilan! 🎉</AlertTitle>
                <AlertDescription className="text-green-700 dark:text-green-400">
                    Bugun sizning tug'ilgan kuningiz. Sizni chin dildan tabriklaymiz va eng ezgu tilaklarni tilab qolamiz!
                </AlertDescription>
            </Alert>
        )}
        {othersBirthday.length > 0 && (
             <Alert className="bg-yellow-100 border-yellow-300 dark:bg-yellow-900/30 dark:border-yellow-700">
                <AlertTitle className="font-bold text-yellow-800 dark:text-yellow-300">Tug'ilgan kunlar! 🎂</AlertTitle>
                <AlertDescription className="text-yellow-700 dark:text-yellow-400">
                    Bugun {othersBirthday.map(p => `${p.name} ${p.context ? `(${p.context})` : ''}`).join(', ')}ning tug'ilgan kuni. Tabriklaymiz!
                </AlertDescription>
            </Alert>
        )}
    </div>
  );
}

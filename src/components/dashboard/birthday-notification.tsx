
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { format } from 'date-fns';

import { db } from "@/lib/firebase";
import type { Student, Teacher } from "@/lib/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords } from "@/lib/utils";

export function BirthdayNotification() {
  const [birthdayPeople, setBirthdayPeople] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchBirthdays = async () => {
      try {
        // FOR TESTING PURPOSES: Always show a birthday notification
        setBirthdayPeople(["Ali Valiyev", "Olim Tursunov"]);
        
        /*
        // REAL LOGIC (commented out for testing)
        const [studentsSnap, teachersSnap] = await Promise.all([
          getDocs(collection(db, "students")),
          getDocs(collection(db, "teachers"))
        ]);

        const today = new Date();
        const todayMonthDayForStudent = format(today, 'dd.MM');
        const todayMonthDayForTeacher = format(today, 'MM-dd');

        const birthdayStudents = studentsSnap.docs
          .map(doc => doc.data() as Student)
          .filter(student => student.dateOfBirth.startsWith(todayMonthDayForStudent));
        
        const birthdayTeachers = teachersSnap.docs
          .map(doc => doc.data() as Teacher)
          .filter(teacher => teacher.dateOfBirth.endsWith(todayMonthDayForTeacher));

        const names = [
          ...birthdayStudents.map(s => `${capitalizeWords(s.firstName)} ${capitalizeWords(s.lastName)}`),
          ...birthdayTeachers.map(t => `${capitalizeWords(t.firstName)} ${capitalizeWords(t.lastName)}`)
        ];
        
        setBirthdayPeople(names);
        */

      } catch (error) {
        console.error("Error fetching birthday data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchBirthdays();
  }, []);

  if (isLoading) {
    return <Skeleton className="h-16 w-full mb-6" />;
  }

  if (birthdayPeople.length === 0) {
    return null;
  }

  return (
    <Alert className="mb-6 bg-yellow-100 border-yellow-300 dark:bg-yellow-900/30 dark:border-yellow-700">
      <AlertTitle className="font-bold text-yellow-800 dark:text-yellow-300">Tug'ilgan kunlar! 🎂</AlertTitle>
      <AlertDescription className="text-yellow-700 dark:text-yellow-400">
        Bugun {birthdayPeople.join(', ')}ning tug'ilgan kuni. Tabriklaymiz!
      </AlertDescription>
    </Alert>
  );
}

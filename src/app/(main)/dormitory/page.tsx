
"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { onAuthStateChanged, User } from "firebase/auth";
import { useRouter } from "next/navigation";

import { db, auth } from "@/lib/firebase";
import type { Student } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { DormitoryAttendanceSheet } from "@/components/dormitory/dormitory-attendance-sheet";
import { useTranslation } from "@/hooks/use-translation";

export default function DormitoryPage() {
  const [dormitoryStudents, setDormitoryStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const { t } = useTranslation();

  const fetchDormitoryStudents = useCallback(async () => {
    setIsLoading(true);
    try {
      const q = query(collection(db, "students"), where("hasDormitory", "==", true));
      const studentsSnapshot = await getDocs(q);
      const studentsData = studentsSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as Student))
        .sort((a, b) => a.lastName.localeCompare(b.lastName));
      setDormitoryStudents(studentsData);
    } catch (error) {
      console.error("Error fetching dormitory students:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        if (user.email !== 'samandarsuhrobjonov@gmail.com') {
          router.push('/teacher/dashboard');
          return;
        }
        fetchDormitoryStudents();
      } else {
        router.push('/login');
        setIsLoading(false);
      }
    });
    return () => unsubscribe();
  }, [fetchDormitoryStudents, router]);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('dormitory_title')} />
      <DormitoryAttendanceSheet
        students={dormitoryStudents}
        isLoading={isLoading}
        onAttendanceTaken={fetchDormitoryStudents}
      />
    </div>
  );
}

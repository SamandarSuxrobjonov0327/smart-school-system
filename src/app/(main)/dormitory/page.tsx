
"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { onAuthStateChanged, User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";

import { db, auth } from "@/lib/firebase";
import type { Student } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { DormitoryAttendanceSheet } from "@/components/dormitory/dormitory-attendance-sheet";
import { useTranslation } from "@/hooks/use-translation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";

export default function DormitoryPage() {
  const [dormitoryStudents, setDormitoryStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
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
        <Card>
            <CardHeader>
                <CardTitle>Davomat varaqasi</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="grid gap-2 w-full md:w-auto">
                    <label htmlFor="date-picker" className="text-sm font-medium">{t('label_date')}</label>
                    <Popover>
                        <PopoverTrigger asChild>
                        <Button
                            id="date-picker"
                            variant={"outline"}
                            className="w-full md:w-[280px] justify-start text-left font-normal"
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {selectedDate ? format(selectedDate, "PPP") : <span>{t('pick_a_date')}</span>}
                        </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                        <Calendar
                            mode="single"
                            selected={selectedDate}
                            onSelect={(date) => setSelectedDate(date || new Date())}
                            initialFocus
                        />
                        </PopoverContent>
                    </Popover>
                </div>
            </CardContent>
        </Card>
      <DormitoryAttendanceSheet
        students={dormitoryStudents}
        isLoading={isLoading}
        onAttendanceTaken={fetchDormitoryStudents}
        date={selectedDate}
      />
    </div>
  );
}

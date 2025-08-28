
"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { onAuthStateChanged, User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { format, startOfMonth, endOfMonth, eachDayOfInterval } from "date-fns";
import { Calendar as CalendarIcon, Download } from "lucide-react";
import * as XLSX from "xlsx";

import { db, auth } from "@/lib/firebase";
import type { Student, AttendanceRecord } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { DormitoryAttendanceSheet } from "@/components/dormitory/dormitory-attendance-sheet";
import { useTranslation } from "@/hooks/use-translation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { capitalizeWords } from "@/lib/utils";

const timeSlotNames = ['Kunduzgi', 'Kechki', 'Ertalab'];


export default function DormitoryPage() {
  const [dormitoryStudents, setDormitoryStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const router = useRouter();
  const { t } = useTranslation();
  const { toast } = useToast();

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
  
  const handleExport = async () => {
    if (dormitoryStudents.length === 0) {
        toast({
            variant: "destructive",
            title: "O'quvchilar yo'q!",
            description: "Hisobot yaratish uchun yotoqxonada o'quvchilar bo'lishi kerak.",
        });
        return;
    }
    setIsExporting(true);

    try {
        const monthStart = startOfMonth(selectedDate);
        const monthEnd = endOfMonth(selectedDate);
        const monthDays = eachDayOfInterval({ start: monthStart, end: monthEnd });
        const startDateString = format(monthStart, 'yyyy-MM-dd');
        const endDateString = format(monthEnd, 'yyyy-MM-dd');

        const attendanceQuery = query(
            collection(db, "attendance"), 
            where('classId', '==', 'dormitory_main'),
            where("date", ">=", startDateString),
            where("date", "<=", endDateString)
        );
        const attendanceSnap = await getDocs(attendanceQuery);
        
        const attendanceData: Record<string, AttendanceRecord> = {};
        attendanceSnap.forEach(doc => {
            // Use date field to map since ID is not predictable anymore
            attendanceData[doc.data().date] = doc.data() as AttendanceRecord;
        });

        const reportData: any[] = [];
        const headers: string[] = ["O'quvchi F.I.Sh."];
        monthDays.forEach(day => {
            const dayNum = format(day, 'dd');
            timeSlotNames.forEach(slotName => {
                headers.push(`${dayNum} - ${slotName}`);
            });
        });

        dormitoryStudents.forEach(student => {
            const row: Record<string, string> = { "O'quvchi F.I.Sh.": `${capitalizeWords(student.firstName)} ${capitalizeWords(student.lastName)}` };
            monthDays.forEach(day => {
                const dayStr = format(day, 'yyyy-MM-dd');
                const dayRecord = attendanceData[dayStr];
                
                timeSlotNames.forEach((slotName, slotIndex) => {
                    const headerKey = `${format(day, 'dd')} - ${slotName}`;
                    if (dayRecord && dayRecord.records && dayRecord.records[student.id]) {
                         const status = dayRecord.records[student.id][slotIndex];
                         row[headerKey] = status === 'present' ? '+' : status === 'absent' ? '-' : '';
                    } else {
                        row[headerKey] = ''; // No record for this day
                    }
                });
            });
            reportData.push(row);
        });

        const worksheet = XLSX.utils.json_to_sheet(reportData, { header: headers });
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, `Davomat ${format(selectedDate, 'MMMM-yyyy')}`);

        // Adjust column widths
        const cols = [{ wch: 30 }]; // Student name
        for (let i = 1; i < headers.length; i++) {
            cols.push({ wch: 15 });
        }
        worksheet['!cols'] = cols;

        XLSX.writeFile(workbook, `Yotoqxona_Hisoboti_${format(selectedDate, 'MMMM_yyyy')}.xlsx`);

    } catch (error) {
        console.error("Error exporting report:", error);
        toast({
            variant: "destructive",
            title: "Xatolik!",
            description: "Hisobotni yuklab olishda xatolik yuz berdi.",
        });
    } finally {
        setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('dormitory_title')} />
        <Card>
            <CardHeader className="flex flex-row justify-between items-center">
                 <div>
                    <CardTitle>Davomat varaqasi</CardTitle>
                    <CardDescription>Ko'rish yoki o'zgartirish uchun sanani tanlang.</CardDescription>
                </div>
                <div className="flex items-center gap-4">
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
                    <Button onClick={handleExport} disabled={isExporting}>
                        <Download className="mr-2 h-4 w-4" />
                        {isExporting ? "Yuklanmoqda..." : "Hisobotni yuklab olish"}
                    </Button>
                </div>
            </CardHeader>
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

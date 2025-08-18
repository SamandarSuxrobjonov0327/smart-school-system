
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import type { Class, Teacher, TimetableEntry } from "@/lib/types";
import { onAuthStateChanged } from "firebase/auth";

import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon, BookOpen, User } from "lucide-react";
import { format } from "date-fns";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";

const timeSlots = [
    "08:20", "09:15", "10:10", "11:05",
    "12:50", "13:45", "14:40", "15:35"
];
const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];


type CurrentLessonInfo = {
  subject: string;
  teacherName: string;
} | null;

export default function AttendancePage() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [showSheet, setShowSheet] = useState(false);
  const [now, setNow] = useState(new Date());
  const { t } = useTranslation();

  useEffect(() => {
    // Set date on client mount to avoid hydration mismatch
    setSelectedDate(new Date());
    const timer = setInterval(() => setNow(new Date()), 60000); // Update time every minute

    const fetchData = async () => {
      // Not setting loading to true here to avoid flicker, as auth check handles initial loading state
      try {
        const [classesSnapshot, teachersSnapshot, timetableSnapshot] = await Promise.all([
          getDocs(query(collection(db, "classes"), orderBy("name"))),
          getDocs(collection(db, "teachers")),
          getDocs(collection(db, "timetables"))
        ]);
        
        setClasses(classesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
        setTeachers(teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher)));
        setTimetable(timetableSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TimetableEntry)));

      } catch (error) {
        console.error("Error fetching data: ", error);
      } finally {
        setIsLoading(false);
      }
    };
    
    const unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
            fetchData();
        } else {
            setIsLoading(false);
        }
    });


    return () => {
        clearInterval(timer);
        unsubscribe();
    }
  }, []);
  
  const handleSelectClass = (classId: string) => {
      setSelectedClassId(classId);
      setShowSheet(false); // Hide sheet when class changes
  }

  const handleShowStudents = () => {
    if (selectedClassId && selectedDate) {
      setShowSheet(true);
    }
  };
  
  const getCurrentLessonInfo = (): CurrentLessonInfo => {
    if (!selectedClassId) return null;

    const dayName = daysOfWeek[now.getDay()];
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    let currentPeriod = -1;

    for (let i = 0; i < timeSlots.length; i++) {
        const [hour, minute] = timeSlots[i].split(':').map(Number);
        
        const slotTime = new Date(now);
        slotTime.setHours(hour, minute, 0, 0);

        const nextSlotTime = new Date(slotTime);
        nextSlotTime.setMinutes(slotTime.getMinutes() + 45); // Assuming 45 min lesson

        if (now >= slotTime && now < nextSlotTime) {
            currentPeriod = i + 1;
            break;
        }
    }

    if (currentPeriod === -1) return null; // No lesson right now

    const lesson = timetable.find(entry => 
      entry.classId === selectedClassId && 
      entry.day === dayName && 
      entry.period === currentPeriod
    );

    if (!lesson) return null;

    const teacher = teachers.find(t => t.id === lesson.teacherId);
    
    return {
        subject: lesson.subject,
        teacherName: teacher ? `${teacher.firstName} ${teacher.lastName}` : 'N/A'
    }
  }
  
  const getClassTeacher = () => {
      if (!selectedClassId) return null;
      const selectedClass = classes.find(c => c.id === selectedClassId);
      if (!selectedClass) return null;
      return teachers.find(t => t.id === selectedClass.teacherId);
  }

  const currentLesson = getCurrentLessonInfo();
  const classTeacher = getClassTeacher();
  
  const renderTeacherInfo = () => {
    if (isLoading) {
       return <Skeleton className="h-6 w-48"/>;
    }
    if (currentLesson) {
        return (
            <div className="flex items-center gap-4 text-sm text-muted-foreground whitespace-nowrap md:border-l md:pl-4 md:ml-4">
                <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-primary" />
                    <div>
                        <p className="font-bold text-foreground">{currentLesson.subject}</p>
                        <p>{currentLesson.teacherName}</p>
                    </div>
                </div>
            </div>
        )
    }
    if (classTeacher) {
        return (
            <div className="flex items-center gap-2 text-sm text-muted-foreground whitespace-nowrap md:border-l md:pl-4 md:ml-4">
                <User className="h-4 w-4" />
                <div>
                     <p className="font-bold text-foreground">{t('class_teacher')}</p>
                     <p>{classTeacher.firstName} {classTeacher.lastName}</p>
                </div>
            </div>
        )
    }
    return null;
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('attendance_title')} />
      <Card>
        <CardHeader>
          <CardTitle>{t('take_attendance_title')}</CardTitle>
          <CardDescription>
            {t('take_attendance_description')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4 md:items-end mb-6">
            <div className="flex flex-col md:flex-row md:items-end flex-1 w-full gap-4">
              <div className="grid gap-2 flex-1 w-full">
                <label htmlFor="class-select" className="text-sm font-medium">{t('label_class')}</label>
                {isLoading ? <Skeleton className="h-10 w-full" /> :
                  <Select onValueChange={handleSelectClass} value={selectedClassId || undefined}>
                    <SelectTrigger id="class-select">
                      <SelectValue placeholder={t('select_class_placeholder')} />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                }
              </div>
              {selectedClassId && renderTeacherInfo()}
            </div>
            <div className="grid gap-2 w-full md:w-auto">
              <label htmlFor="date-picker" className="text-sm font-medium">{t('label_date')}</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    id="date-picker"
                    variant={"outline"}
                    className="w-full md:w-[280px] justify-start text-left font-normal"
                    disabled={!selectedDate}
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
            <Button onClick={handleShowStudents} disabled={!selectedClassId || !selectedDate} className="w-full md:w-auto">
              {t('show_students_button')}
            </Button>
          </div>

          {showSheet && selectedClassId && selectedDate && (
            <AttendanceSheet classId={selectedClassId} date={selectedDate} />
          )}

        </CardContent>
      </Card>
    </div>
  );
}

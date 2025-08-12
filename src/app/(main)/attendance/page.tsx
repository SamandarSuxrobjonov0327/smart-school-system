
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Class, Teacher } from "@/lib/types";

import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon, User } from "lucide-react";
import { format } from "date-fns";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";
import { Skeleton } from "@/components/ui/skeleton";

export default function AttendancePage() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [showSheet, setShowSheet] = useState(false);

  useEffect(() => {
    // Set date on client mount to avoid hydration mismatch
    setSelectedDate(new Date());

    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [classesSnapshot, teachersSnapshot] = await Promise.all([
          getDocs(query(collection(db, "classes"), orderBy("name"))),
          getDocs(collection(db, "teachers"))
        ]);
        
        setClasses(classesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
        setTeachers(teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher)));

      } catch (error) {
        console.error("Error fetching data: ", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleShowStudents = () => {
    if (selectedClassId && selectedDate) {
      setShowSheet(true);
    }
  };
  
  const getTeacherForSelectedClass = () => {
      if (!selectedClassId) return null;
      const selectedClass = classes.find(c => c.id === selectedClassId);
      if (!selectedClass) return null;
      return teachers.find(t => t.id === selectedClass.teacherId);
  }

  const teacher = getTeacherForSelectedClass();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Attendance" />
      <Card>
        <CardHeader>
          <CardTitle>Take Attendance</CardTitle>
          <CardDescription>
            Select a class and date to take or view attendance records. Teachers can only modify the current day's attendance before saving.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4 items-end mb-6">
            <div className="flex items-end gap-2 flex-1 w-full">
              <div className="grid gap-2 flex-1 w-full">
                <label htmlFor="class-select" className="text-sm font-medium">Class</label>
                {isLoading ? <Skeleton className="h-10 w-full" /> :
                  <Select onValueChange={setSelectedClassId} value={selectedClassId || undefined}>
                    <SelectTrigger id="class-select">
                      <SelectValue placeholder="Select a class" />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                }
              </div>
              {teacher && (
                <div className="flex items-center gap-2 pb-2 text-sm text-muted-foreground whitespace-nowrap">
                    <User className="h-4 w-4" />
                    <span>{teacher.firstName} {teacher.lastName}</span>
                </div>
              )}
            </div>
            <div className="grid gap-2 w-full md:w-auto">
              <label htmlFor="date-picker" className="text-sm font-medium">Date</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    id="date-picker"
                    variant={"outline"}
                    className="w-full md:w-[280px] justify-start text-left font-normal"
                    disabled={!selectedDate}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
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
            <Button onClick={handleShowStudents} disabled={!selectedClassId || !selectedDate}>
              Show Students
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

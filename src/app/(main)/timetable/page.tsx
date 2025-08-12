
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { TimetableEntry, Class, Teacher } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

export default function TimetablePage() {
    const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
    const [classes, setClasses] = useState<Class[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const timeSlots = [
        "08:20 - 09:05", "09:15 - 10:00", "10:10 - 10:55", "11:05 - 11:50",
        "12:00 - 12:45", "12:55 - 13:40", "13:50 - 14:35", "14:45 - 15:30"
    ];
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

    useEffect(() => {
      const fetchData = async () => {
        setIsLoading(true);
        try {
          const [timetableSnapshot, classesSnapshot, teachersSnapshot] = await Promise.all([
            getDocs(collection(db, "timetables")),
            getDocs(collection(db, "classes")),
            getDocs(collection(db, "teachers"))
          ]);

          setTimetable(timetableSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TimetableEntry)));
          setClasses(classesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
          setTeachers(teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher)));

        } catch (error) {
          console.error("Error fetching timetable data: ", error);
        } finally {
          setIsLoading(false);
        }
      };
      fetchData();
    }, []);

    const getEntry = (day: string, period: number) => {
        return timetable.find(e => e.day === day && e.period === period);
    }
    
    const getClassName = (classId: string) => classes.find(c => c.id === classId)?.name || 'N/A';
    const getTeacherName = (teacherId: string) => teachers.find(t => t.id === teacherId)?.lastName || 'N/A';

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Timetable">
        <Button>Create/Edit Timetable</Button>
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>School Timetable</CardTitle>
          <CardDescription>
            Weekly schedule for all classes. The system will warn about conflicts during creation.
          </CardDescription>
        </CardHeader>
        <CardContent>
            <div className="overflow-x-auto">
              <Table className="border">
                <TableHeader>
                    <TableRow>
                        <TableHead className="min-w-[120px]">Time</TableHead>
                        {days.map(day => <TableHead key={day} className="min-w-[150px]">{day}</TableHead>)}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {isLoading ? (
                      Array.from({ length: timeSlots.length }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell><Skeleton className="h-12 w-full" /></TableCell>
                          {days.map(day => <TableCell key={day}><Skeleton className="h-12 w-full" /></TableCell>)}
                        </TableRow>
                      ))
                    ) : (
                      timeSlots.map((slot, index) => (
                        <TableRow key={slot}>
                            <TableCell className="font-medium">{slot}</TableCell>
                            {days.map(day => {
                                const entry = getEntry(day, index + 1);
                                return (
                                    <TableCell key={day}>
                                        {entry ? (
                                            <div className="p-2 rounded-lg bg-secondary text-secondary-foreground">
                                                <p className="font-bold">{getClassName(entry.classId)}</p>
                                                <p>{entry.subject}</p>
                                                <p className="text-xs text-muted-foreground">{getTeacherName(entry.teacherId)}</p>
                                            </div>
                                        ) : null}
                                    </TableCell>
                                )
                            })}
                        </TableRow>
                      ))
                    )}
                </TableBody>
              </Table>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}

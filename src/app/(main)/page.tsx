
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { Users, ClipboardCheck, AlertTriangle } from "lucide-react";
import { format, startOfDay } from 'date-fns';

import { db } from "@/lib/firebase";
import type { Student, Teacher, AttendanceRecord } from "@/lib/types";
import { mockNotifications } from "@/lib/mock-data";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { AttendanceChart } from "@/components/dashboard/attendance-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardPage() {
  const [totalStudents, setTotalStudents] = useState(0);
  const [totalTeachers, setTotalTeachers] = useState(0);
  const [recentTeachers, setRecentTeachers] = useState<Teacher[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [presentStudents, setPresentStudents] = useState(0);
  const [attendancePercentage, setAttendancePercentage] = useState(0);

  const pendingActions = mockNotifications.filter(n => !n.read && n.type === 'alert').length;
  
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const todayStr = format(new Date(), 'yyyy-MM-dd');

        const [studentsSnapshot, teachersSnapshot, attendanceSnapshot] = await Promise.all([
          getDocs(collection(db, "students")),
          getDocs(query(collection(db, "teachers"))),
          getDocs(query(collection(db, "attendance"), where("date", "==", todayStr)))
        ]);
        
        const studentsCount = studentsSnapshot.size;
        setTotalStudents(studentsCount);
        setTotalTeachers(teachersSnapshot.size);

        // Calculate real attendance
        if (studentsCount > 0) {
          let presentCount = 0;
          if (!attendanceSnapshot.empty) {
            const attendanceRecords = attendanceSnapshot.docs.map(doc => doc.data().records);
            const allTodayRecords: Record<string, any> = Object.assign({}, ...attendanceRecords);
            
            // Get a unique list of all student IDs who have a record today
            const studentsWithRecords = Object.keys(allTodayRecords);
            
            // Count students who were present or late for the first period
            studentsWithRecords.forEach(studentId => {
              const status = allTodayRecords[studentId]?.[0]; // Check first period
              if (status === 'present' || status === 'late') {
                presentCount++;
              }
            });
            // Students without any record for today are considered absent
          }
           
          setPresentStudents(presentCount);
          const percentage = studentsCount > 0 ? Math.round((presentCount / studentsCount) * 100) : 0;
          setAttendancePercentage(percentage);
        } else {
            setPresentStudents(0);
            setAttendancePercentage(0);
        }

        const teachersData = teachersSnapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() } as Teacher))
            .sort((a, b) => new Date(b.hireDate).getTime() - new Date(a.hireDate).getTime())
            .slice(0, 5);
        setRecentTeachers(teachersData);

      } catch (error) {
        console.error("Error fetching dashboard data:", error);
        // Optionally show a toast message here
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);


  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Dashboard" />
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Students" value={isLoading ? <Skeleton className="h-6 w-12"/> : totalStudents.toString()} icon={Users} />
        <StatCard title="Total Teachers" value={isLoading ? <Skeleton className="h-6 w-12"/> : totalTeachers.toString()} icon={Users} />
        <StatCard 
          title="Attendance Today" 
          value={isLoading ? <Skeleton className="h-6 w-12"/> : presentStudents.toString()} 
          percentage={isLoading ? undefined : attendancePercentage}
          icon={ClipboardCheck} 
          description="Across all classes"
        />
        <StatCard title="Pending Actions" value={pendingActions.toString()} icon={AlertTriangle} description="Require admin review"/>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <div className="lg:col-span-4">
          <AttendanceChart />
        </div>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="font-headline">Recent Teachers</CardTitle>
          </CardHeader>
          <CardContent>
             <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Department</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {isLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                          <TableCell><Skeleton className="h-6 w-24 rounded-full" /></TableCell>
                        </TableRow>
                      ))
                    ) : recentTeachers.map(teacher => (
                        <TableRow key={teacher.id}>
                            <TableCell className="font-medium">{teacher.firstName} {teacher.lastName}</TableCell>
                            <TableCell>{teacher.subject}</TableCell>
                            <TableCell>
                                <Badge variant="secondary">{teacher.department}</Badge>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

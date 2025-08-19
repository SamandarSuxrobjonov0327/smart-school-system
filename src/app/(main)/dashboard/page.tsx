
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, query, where, getCountFromServer, onSnapshot } from "firebase/firestore";
import { Users, ClipboardCheck, AlertTriangle } from "lucide-react";
import { format } from 'date-fns';
import { onAuthStateChanged, User } from "firebase/auth";
import { useRouter } from "next/navigation";

import { db, auth } from "@/lib/firebase";
import type { Student, Teacher, AttendanceRecord, Notification } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { AttendanceChart } from "@/components/dashboard/attendance-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";
import { BirthdayNotification } from "@/components/dashboard/birthday-notification";

export default function DashboardPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [totalStudents, setTotalStudents] = useState(0);
  const [totalTeachers, setTotalTeachers] = useState(0);
  const [recentTeachers, setRecentTeachers] = useState<Teacher[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [presentStudents, setPresentStudents] = useState(0);
  const [attendancePercentage, setAttendancePercentage] = useState(0);
  const [pendingActions, setPendingActions] = useState(0);
  const { t } = useTranslation();
  const router = useRouter();
  
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user) {
        if (user.email !== 'samandarsuhrobjonov@gmail.com') {
            router.push('/teacher/dashboard');
            return;
        }

        const fetchData = async () => {
          setIsLoading(true);
          try {
            const todayStr = format(new Date(), 'yyyy-MM-dd');

            const studentsCollection = collection(db, "students");
            const teachersCollection = collection(db, "teachers");

            const [studentsSnapshot, teachersSnapshot, attendanceSnapshot] = await Promise.all([
              getCountFromServer(studentsCollection),
              getDocs(query(teachersCollection)),
              getDocs(query(collection(db, "attendance"), where("date", "==", todayStr)))
            ]);
            
            const studentsCount = studentsSnapshot.data().count;
            setTotalStudents(studentsCount);
            setTotalTeachers(teachersSnapshot.size);

            // Calculate real attendance
            if (studentsCount > 0) {
              let presentCount = 0;
              const presentStudentsSet = new Set<string>();

              if (!attendanceSnapshot.empty) {
                attendanceSnapshot.forEach(doc => {
                    const records = doc.data().records as Record<string, any>;
                     Object.keys(records).forEach(studentId => {
                         const status = records[studentId]?.[0]; // Check first period
                         if(status === 'present' || status === 'late') {
                            presentStudentsSet.add(studentId);
                         }
                     })
                });
              }
              presentCount = presentStudentsSet.size;
              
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
          } finally {
            setIsLoading(false);
          }
        };

        fetchData();

        const notificationsQuery = query(collection(db, "notifications"), where("read", "==", false), where("type", "==", "alert"));
        const unsubscribeNotifications = onSnapshot(notificationsQuery, (snapshot) => {
            setPendingActions(snapshot.size);
        });
        
        return () => unsubscribeNotifications();

      } else {
        router.push('/login');
        setIsLoading(false);
      }
    });

    return () => unsubscribe();
  }, [router]);


  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('dashboard_title')} />
      <BirthdayNotification />
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title={t('total_students')} value={isLoading ? <Skeleton className="h-6 w-12"/> : totalStudents.toString()} icon={Users} />
        <StatCard title={t('total_teachers')} value={isLoading ? <Skeleton className="h-6 w-12"/> : totalTeachers.toString()} icon={Users} />
        <StatCard 
          title={t('attendance_today')}
          value={isLoading ? <Skeleton className="h-6 w-12"/> : presentStudents.toString()} 
          percentage={isLoading ? undefined : attendancePercentage}
          icon={ClipboardCheck} 
          description={t('attendance_description')}
        />
        <StatCard title={t('pending_actions')} value={isLoading ? <Skeleton className="h-6 w-12"/> : pendingActions.toString()} icon={AlertTriangle} description={t('pending_actions_description')}/>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <div className="lg:col-span-4">
          <AttendanceChart />
        </div>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="font-headline">{t('recent_teachers_title')}</CardTitle>
          </CardHeader>
          <CardContent>
             <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>{t('table_header_name')}</TableHead>
                        <TableHead>{t('table_header_subject')}</TableHead>
                        <TableHead>{t('table_header_department')}</TableHead>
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
                            <TableCell>{teacher.subjects?.[0] || 'N/A'}</TableCell>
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

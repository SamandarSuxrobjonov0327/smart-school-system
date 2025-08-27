
"use client";

import { useEffect, useState, useCallback } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Edit, Users, ArrowRight, BookOpen, AlertTriangle, CalendarCheck, Wallet, CheckCircle } from "lucide-react";
import { format, startOfMonth, getDay, isAfter, isBefore } from 'date-fns';

import { db, auth } from "@/lib/firebase";
import type { Teacher, Class, StudentGroup, TimetableEntry, AttendanceRecord, SalaryGrade, Student } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords } from "@/lib/utils";
import { BirthdayNotification } from "@/components/dashboard/birthday-notification";
import { Button } from "@/components/ui/button";
import { EditMyProfileDialog } from "@/components/teachers/edit-my-profile-dialog";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { createNotification } from "@/ai/flows/create-notification";
import { StatCard } from "@/components/dashboard/stat-card";


type TeacherClass = Class & { studentCount: number };
type Lesson = {
    key: string;
    startTime: string;
    endTime: string;
    subject: string;
    classOrGroupName: string;
    classId?: string;
    groupId?: string;
    teacherRate: number;
    groupType?: 'major' | 'compulsory';
    groupLessons?: StudentGroup['lessons'];
};

const dayMap = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const lessonDurationMinutes = 45;
const timeSlots = [ "08:20", "09:15", "10:10", "11:05", "12:50", "13:45", "14:40", "15:35" ];

export default function TeacherDashboardPage() {
    const [teacherData, setTeacherData] = useState<Teacher | null>(null);
    const [teacherClass, setTeacherClass] = useState<TeacherClass | null>(null);
    const [dailyLessons, setDailyLessons] = useState<Lesson[]>([]);
    const [attendedLessons, setAttendedLessons] = useState<Set<string>>(new Set());
    const [missedLessons, setMissedLessons] = useState<Lesson[]>([]);
    const [monthlySalary, setMonthlySalary] = useState(0);

    const [isLoading, setIsLoading] = useState(true);
    const [now, setNow] = useState(new Date());
    
    const [selectedAttendance, setSelectedAttendance] = useState<(Lesson & { date: Date }) | null>(null);
    const router = useRouter();

    const fetchDashboardData = useCallback(async (currentUser: FirebaseUser) => {
        setIsLoading(true);
        try {
            const teacherDocRef = doc(db, "teachers", currentUser.uid);
            const teacherDocSnap = await getDoc(teacherDocRef);

            if (!teacherDocSnap.exists()) {
                 if (currentUser.email !== 'samandarsuhrobjonov@gmail.com') router.push('/login');
                 return;
            }
            
            const teacher = { id: teacherDocSnap.id, ...teacherDocSnap.data() } as Teacher;
            setTeacherData(teacher);

            // Fetch all necessary data in parallel
            const today = new Date();
            const todayStr = format(today, 'yyyy-MM-dd');
            const dayName = dayMap[getDay(today)];
            
            const [
                classesSnap, groupsSnap, timetableSnap, attendanceSnap, salaryGradesSnap, classesForSupervisionSnap
            ] = await Promise.all([
                getDocs(collection(db, "classes")),
                getDocs(query(collection(db, "studentGroups"), where("teacherId", "==", currentUser.uid))),
                getDocs(query(collection(db, "timetables"), where("teacherId", "==", currentUser.uid), where("day", "==", dayName))),
                getDocs(query(collection(db, "attendance"), where("updatedBy", "==", currentUser.uid), where("date", "==", todayStr))),
                getDocs(collection(db, "salaryGrades")),
                getDocs(query(collection(db, "classes"), where("teacherId", "==", currentUser.uid))),
            ]);

            const allClasses = classesSnap.docs.map(d => ({id: d.id, ...d.data()} as Class));
            const salaryGrades = salaryGradesSnap.docs.map(d => ({id: d.id, ...d.data()} as SalaryGrade));
            const teacherRate = salaryGrades.find(sg => sg.id === teacher.salaryGradeId)?.rate || 0;

            // Process supervised class
            if (!classesForSupervisionSnap.empty) {
                const classDoc = classesForSupervisionSnap.docs[0];
                const classData = { id: classDoc.id, ...classDoc.data() } as Class;
                const studentsSnap = await getDocs(query(collection(db, "students"), where("classId", "==", classData.id)));
                setTeacherClass({ ...classData, studentCount: studentsSnap.size });
            }

            // Process today's lessons
            const todayLessons: Lesson[] = [];
            
            // Regular timetable lessons
            timetableSnap.forEach(doc => {
                const entry = doc.data() as TimetableEntry;
                const lessonClass = allClasses.find(c => c.id === entry.classId);
                if (lessonClass) {
                    const startTime = timeSlots[entry.period - 1];
                    const [hour, minute] = startTime.split(':').map(Number);
                    const endTimeDate = new Date(today);
                    endTimeDate.setHours(hour, minute + lessonDurationMinutes, 0, 0);

                    todayLessons.push({
                        key: `${entry.classId}_${entry.period}`,
                        startTime,
                        endTime: format(endTimeDate, 'HH:mm'),
                        subject: entry.subject,
                        classOrGroupName: lessonClass.name,
                        classId: entry.classId,
                        teacherRate
                    });
                }
            });

            // High school group lessons
            groupsSnap.forEach(doc => {
                const group = doc.data() as StudentGroup;
                (group.lessons || []).filter(l => l.day === dayName).forEach(lesson => {
                    todayLessons.push({
                        key: `${group.id}_1`, // Group lessons are always period 1 for their attendance doc
                        startTime: lesson.startTime,
                        endTime: lesson.endTime,
                        subject: group.subject,
                        classOrGroupName: group.name,
                        groupId: group.id,
                        teacherRate,
                        groupType: group.type,
                        groupLessons: group.lessons
                    });
                });
            });

            todayLessons.sort((a,b) => a.startTime.localeCompare(b.startTime));
            setDailyLessons(todayLessons);

            // Process attendance
            const attended = new Set<string>();
            attendanceSnap.forEach(doc => {
                const record = doc.data() as AttendanceRecord;
                const key = record.groupId 
                    ? `${record.groupId}_1` 
                    : `${record.classId}_${Object.keys(record.saveCounts || {})[0] || ''}`;
                attended.add(key);
            });
            setAttendedLessons(attended);
            
            // Calculate this month's salary
            const monthStart = startOfMonth(today);
            const monthEnd = today;

            const salaryQuery = query(collection(db, "transactions"), 
                where("studentId", "==", `manual_salary_${currentUser.uid}`)
            );
            const salarySnap = await getDocs(salaryQuery);
            
            const totalSalary = salarySnap.docs
                .map(doc => doc.data())
                .filter(transaction => {
                    const transactionDate = new Date(transaction.date);
                    return isAfter(transactionDate, monthStart) && isBefore(transactionDate, monthEnd);
                })
                .reduce((sum, transaction) => sum + transaction.amount, 0);

            setMonthlySalary(totalSalary);

        } catch (error) {
            console.error("Error fetching user data:", error);
            if ((error as any).code === 'permission-denied' || (error as any).code === 'unauthenticated') {
                router.push('/login');
            }
        } finally {
            setIsLoading(false);
        }
    }, [router]);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            if (currentUser) {
                fetchDashboardData(currentUser);
            } else {
                router.push('/login');
            }
        });
        const timer = setInterval(() => setNow(new Date()), 60000); // Update time every minute
        return () => {
            unsubscribe();
            clearInterval(timer);
        }
    }, [fetchDashboardData, router]);
    
    useEffect(() => {
        const checkMissedLessons = async () => {
            if (!teacherData || dailyLessons.length === 0) return;

            const missed: Lesson[] = [];
            const notificationPromises: Promise<any>[] = [];

            for (const lesson of dailyLessons) {
                const [endHour, endMinute] = lesson.endTime.split(':').map(Number);
                const endTimeDate = new Date();
                endTimeDate.setHours(endHour, endMinute, 0, 0);
                
                const isMissed = isAfter(new Date(), endTimeDate) && !attendedLessons.has(lesson.key);

                if (isMissed) {
                    missed.push(lesson);
                    // Check if notification for this missed lesson was already sent
                    const notifQuery = query(collection(db, "notifications"), 
                        where("type", "==", "alert"),
                        where("metadata.teacherId", "==", teacherData.id),
                        where("metadata.classId", "==", lesson.classId || null),
                        where("metadata.date", "==", format(new Date(), 'yyyy-MM-dd')),
                        where("metadata.subject", "==", lesson.subject)
                    );
                    const existingNotifs = await getDocs(notifQuery);
                    
                    if (existingNotifs.empty) {
                        const period = lesson.classId ? parseInt(lesson.key.split('_')[1]) : 1;
                        notificationPromises.push(createNotification({
                            title: "O'tilmagan dars haqida ogohlantirish",
                            description: `${teacherData.firstName} ${teacherData.lastName} bugun ${lesson.classOrGroupName}da ${lesson.subject} darsini o'tmadi. Shu sababli, bu dars uchun maosh hisoblanmadi.`,
                            type: 'alert',
                            metadata: {
                                teacherId: teacherData.id,
                                classId: lesson.classId,
                                date: format(new Date(), 'yyyy-MM-dd'),
                                period: period,
                                subject: lesson.subject
                            }
                        }));
                    }
                }
            }
            setMissedLessons(missed);
            if (notificationPromises.length > 0) {
                await Promise.all(notificationPromises);
            }
        };

        checkMissedLessons();

    }, [now, dailyLessons, attendedLessons, teacherData]);


    const handleLessonClick = (lesson: Lesson, isCurrent: boolean) => {
        if (isCurrent) {
            setSelectedAttendance({ ...lesson, date: new Date() });
        }
    };
    
    const handleAttendanceSaved = () => {
       if (auth.currentUser) {
            fetchDashboardData(auth.currentUser);
       }
       setSelectedAttendance(null);
    }
    
    const isCurrentLesson = useCallback((lesson: Lesson) => {
        const currentTime = new Date();
        const [startHour, startMinute] = lesson.startTime.split(':').map(Number);
        const [endHour, endMinute] = lesson.endTime.split(':').map(Number);

        const startTime = new Date();
        startTime.setHours(startHour, startMinute, 0, 0);
        const endTime = new Date();
        endTime.setHours(endHour, endMinute, 0, 0);

        return isAfter(currentTime, startTime) && isBefore(currentTime, endTime);
    }, []);


    if (isLoading) {
        return (
            <div className="flex flex-col gap-8 p-4 md:p-8">
                <PageHeader title={<Skeleton className="h-8 w-48" />} />
                 <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-24 w-full" />
                </div>
                <Skeleton className="h-48 w-full" />
            </div>
        );
    }
    
    if (!teacherData) {
        return null; // or a proper error/loading state
    }

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={`Xush kelibsiz, ${capitalizeWords(teacherData.firstName)}!`}>
                 <EditMyProfileDialog teacher={teacherData} onProfileUpdated={() => auth.currentUser && fetchDashboardData(auth.currentUser)}>
                    <Button>
                        <Edit className="mr-2 h-4 w-4" />
                        Profilni tahrirlash
                    </Button>
                </EditMyProfileDialog>
            </PageHeader>
            <BirthdayNotification />
            
            <StatCard
                title="Shu oydagi jami hisoblangan maoshingiz"
                value={`${monthlySalary.toLocaleString('uz-UZ')} so'm`}
                icon={Wallet}
                cardClassName="bg-green-100 dark:bg-green-900/50 border-green-500/50"
             />

            {teacherClass && (
                 <Card>
                    <CardHeader>
                        <CardTitle className="font-headline">Mening sinfim</CardTitle>
                        <CardDescription>Siz ushbu sinfga rahbar etib tayinlangansiz.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <h3 className="text-2xl font-bold">{capitalizeWords(teacherClass.name)}</h3>
                        <div className="flex items-center text-muted-foreground mt-2">
                            <Users className="w-4 h-4 mr-2" />
                            <span>{teacherClass.studentCount} nafar o'quvchi</span>
                        </div>
                    </CardContent>
                    <CardFooter>
                         <Button asChild>
                            <Link href={`/classes/${teacherClass.id}`}>
                                Sinfni ko'rish
                                <ArrowRight className="ml-2 h-4 w-4" />
                            </Link>
                        </Button>
                    </CardFooter>
                </Card>
            )}

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><CalendarCheck/> Bugungi dars jadvali</CardTitle>
                    <CardDescription>Davomat olish uchun joriy dars ustiga bosing. Dars tugaguncha davomat olishingiz mumkin.</CardDescription>
                </CardHeader>
                <CardContent>
                    {dailyLessons.length === 0 ? (
                        <p className="text-muted-foreground text-center py-8">Bugun sizda darslar mavjud emas.</p>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {dailyLessons.map(lesson => {
                                const isCurrent = isCurrentLesson(lesson);
                                const isAttended = attendedLessons.has(lesson.key);
                                
                                return (
                                    <Button
                                        key={lesson.key}
                                        variant={isCurrent ? "default" : isAttended ? "outline" : "secondary"}
                                        className="h-auto p-4 text-left flex flex-col items-start justify-start relative"
                                        onClick={() => handleLessonClick(lesson, isCurrent)}
                                        disabled={!isCurrent || isAttended}
                                    >
                                        {isAttended && <div className="absolute top-2 right-2 p-1 bg-green-500 rounded-full text-white"><CheckCircle className="h-4 w-4"/></div>}
                                        <p className="text-xs text-muted-foreground">{lesson.startTime} - {lesson.endTime}</p>
                                        <p className="font-bold text-lg">{capitalizeWords(lesson.subject)}</p>
                                        <div className="flex items-center gap-2 mt-1">
                                            <BookOpen className="h-4 w-4"/>
                                            <p>{capitalizeWords(lesson.classOrGroupName)}</p>
                                        </div>
                                    </Button>
                                )
                            })}
                        </div>
                    )}
                </CardContent>
            </Card>

            {missedLessons.length > 0 && (
                 <Card className="border-destructive">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-destructive"><AlertTriangle/> O'tilmagan darslar</CardTitle>
                        <CardDescription>Ushbu darslar uchun davomat olinmagan va ish haqi hisoblanmagan.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                             {missedLessons.map(lesson => (
                                <div key={lesson.key} className="p-3 rounded-lg bg-secondary">
                                    <p className="text-xs text-muted-foreground">{lesson.startTime} - {lesson.endTime}</p>
                                    <p className="font-semibold">{capitalizeWords(lesson.subject)}</p>
                                    <p className="text-sm">{capitalizeWords(lesson.classOrGroupName)}</p>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            <Dialog open={!!selectedAttendance} onOpenChange={(open) => !open && setSelectedAttendance(null)}>
                <DialogContent className="max-w-4xl">
                     {selectedAttendance && (
                        <>
                            <DialogHeader>
                                <DialogTitle>Davomat olish: {capitalizeWords(selectedAttendance.subject)} ({capitalizeWords(selectedAttendance.classOrGroupName)})</DialogTitle>
                                <DialogDescription>
                                    {format(selectedAttendance.date, 'dd MMMM yyyy')} uchun davomat varaqasi.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="p-0 pt-4">
                                <AttendanceSheet 
                                    classId={selectedAttendance.classId}
                                    groupId={selectedAttendance.groupId}
                                    date={selectedAttendance.date}
                                    activePeriod={selectedAttendance.classId ? parseInt(selectedAttendance.key.split('_')[1]) : 1}
                                    teacherRate={selectedAttendance.teacherRate}
                                    onClose={handleAttendanceSaved}
                                    groupType={selectedAttendance.groupType}
                                    groupLessons={selectedAttendance.groupLessons}
                                />
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}

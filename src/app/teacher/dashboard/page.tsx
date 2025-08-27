
"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Edit, Users, ArrowRight, Wallet, CalendarDays } from "lucide-react";
import { isAfter, startOfMonth } from 'date-fns';

import { db, auth } from "@/lib/firebase";
import type { Teacher, Class, StudentGroup, TimetableEntry, Room, Student } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords } from "@/lib/utils";
import { BirthdayNotification } from "@/components/dashboard/birthday-notification";
import { Button } from "@/components/ui/button";
import { EditMyProfileDialog } from "@/components/teachers/edit-my-profile-dialog";
import { StatCard } from "@/components/dashboard/stat-card";
import { TeacherWeeklyTimetable } from "@/components/teachers/teacher-weekly-timetable";
import { TakeAttendanceButton, type Lesson } from "@/components/teachers/take-attendance-button";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";


export default function TeacherDashboardPage() {
    const [teacherData, setTeacherData] = useState<Teacher | null>(null);
    const [teacherClass, setTeacherClass] = useState<Class | null>(null);
    const [dailyLessons, setDailyLessons] = useState<Lesson[]>([]);
    const [attendedLessons, setAttendedLessons] = useState<Set<string>>(new Set<string>());
    const [monthlySalary, setMonthlySalary] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [allClasses, setAllClasses] = useState<Class[]>([]);
    const [allRooms, setAllRooms] = useState<Room[]>([]);
    const [isWeeklyTimetableVisible, setIsWeeklyTimetableVisible] = useState(false);
    const [teacherGroups, setTeacherGroups] = useState<StudentGroup[]>([]);
    const [missedLessons, setMissedLessons] = useState<Lesson[]>([]);
    const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
    
    const router = useRouter();

    const fetchDashboardData = useCallback(async (currentUser: FirebaseUser) => {
        setIsLoading(true);
        try {
            const teacherDocRef = doc(db, "teachers", currentUser.uid);
            const teacherDocSnap = await getDoc(teacherDocRef);

            if (!teacherDocSnap.exists()) {
                 if (currentUser.email !== 'samandarsuhrobjonov@gmail.com') router.push('/login');
                 setIsLoading(false);
                 return;
            }
            
            const teacher = { id: teacherDocSnap.id, ...teacherDocSnap.data() } as Teacher;
            setTeacherData(teacher);

        } catch (error) {
            console.error("Error fetching user data:", error);
            if ((error as any).code === 'permission-denied' || (error as any).code === 'unauthenticated') {
                router.push('/login');
            }
        } finally {
            setIsLoading(false);
        }
    }, [router]);
    
    const fetchSalary = useCallback(async (currentUser: FirebaseUser) => {
         const monthStart = startOfMonth(new Date());
         const salarySnap = await getDocs(query(collection(db, "transactions"), where("studentId", "==", `manual_salary_${currentUser.uid}`)));
         const totalSalary = salarySnap.docs
             .map(doc => doc.data())
             .filter(transaction => isAfter(new Date(transaction.date), monthStart))
             .reduce((sum, transaction) => sum + transaction.amount, 0);
         setMonthlySalary(totalSalary);
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            if (currentUser) {
                fetchDashboardData(currentUser);
                fetchSalary(currentUser);
            } else {
                router.push('/login');
            }
        });
        return () => unsubscribe();
    }, [fetchDashboardData, fetchSalary, router]);

    const handleAttendanceSaved = (lessonKey: string) => {
        setAttendedLessons(prev => new Set(prev).add(lessonKey));
        setSelectedLesson(null); // Close the sheet
        if(auth.currentUser) {
            fetchSalary(auth.currentUser);
        }
    };

    const handleCloseAttendanceSheet = useCallback(() => {
        if(selectedLesson) {
            handleAttendanceSaved(selectedLesson.key);
        }
    }, [selectedLesson]);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={isLoading ? <Skeleton className="h-8 w-48"/> : `Xush kelibsiz, ${capitalizeWords(teacherData?.firstName || '')}!`}>
                 {teacherData && <EditMyProfileDialog teacher={teacherData} onProfileUpdated={() => auth.currentUser && fetchDashboardData(auth.currentUser)}>
                    <Button>
                        <Edit className="mr-2 h-4 w-4" />
                        Profilni tahrirlash
                    </Button>
                </EditMyProfileDialog>}
            </PageHeader>
            <BirthdayNotification />
            
            <StatCard
                title="Shu oydagi jami hisoblangan maoshingiz"
                value={isLoading ? <Skeleton className="h-8 w-32" /> : `${monthlySalary.toLocaleString('uz-UZ')} so'm`}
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
                            <span>{(teacherClass as any).studentCount} nafar o'quvchi</span>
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
                    <CardTitle>Bugungi darslar</CardTitle>
                    <CardDescription>Davomat olish uchun dars ustiga bosing.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {Array.from({length: 3}).map((_, i) => <Skeleton key={i} className="h-24"/>)}
                         </div>
                    ) : dailyLessons.length === 0 ? (
                        <p className="text-muted-foreground text-center py-8">Bugun sizda darslar mavjud emas.</p>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {dailyLessons.map(lesson => (
                                <TakeAttendanceButton
                                    key={lesson.key}
                                    lesson={lesson}
                                    isAttended={attendedLessons.has(lesson.key)}
                                    onTakeAttendance={() => setSelectedLesson(lesson)}
                                />
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Haftalik Dars Jadvali</CardTitle>
                    <CardDescription>
                        To'liq dars jadvalingizni ko'rish yoki yashirish.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Button 
                        onClick={() => setIsWeeklyTimetableVisible(!isWeeklyTimetableVisible)}
                        variant="outline"
                    >
                        <CalendarDays className="mr-2 h-4 w-4" />
                        {isWeeklyTimetableVisible ? "Jadvalni yopish" : "Haftalik jadvalni ko'rish"}
                    </Button>
                </CardContent>
            </Card>
            
            {isWeeklyTimetableVisible && teacherData && (
                 <TeacherWeeklyTimetable
                    teacherId={teacherData.id}
                    allClasses={allClasses}
                    allRooms={allRooms}
                />
            )}

            {selectedLesson && (
                <AttendanceSheet
                    lesson={selectedLesson}
                    onClose={handleCloseAttendanceSheet}
                />
            )}
        </div>
    );
}

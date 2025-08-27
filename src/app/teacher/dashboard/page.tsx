
"use client";

import { useEffect, useState, useCallback } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, collection, query, getDocs, where } from "firebase/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Edit, Users, ArrowRight, Wallet } from "lucide-react";
import { isAfter, startOfMonth } from 'date-fns';

import { db, auth } from "@/lib/firebase";
import type { Teacher, Class, Room, SalaryGrade, Transaction } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords } from "@/lib/utils";
import { BirthdayNotification } from "@/components/dashboard/birthday-notification";
import { Button } from "@/components/ui/button";
import { EditMyProfileDialog } from "@/components/teachers/edit-my-profile-dialog";
import { StatCard } from "@/components/dashboard/stat-card";
import { TeacherWeeklyTimetable } from "@/components/teachers/teacher-weekly-timetable";
import type { Lesson } from "@/components/teachers/teacher-weekly-timetable";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";

export default function TeacherDashboardPage() {
    const [teacherData, setTeacherData] = useState<Teacher | null>(null);
    const [teacherClass, setTeacherClass] = useState<Class | null>(null);
    const [monthlySalary, setMonthlySalary] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [allClasses, setAllClasses] = useState<Class[]>([]);
    const [allRooms, setAllRooms] = useState<Room[]>([]);
    const [allTeachers, setAllTeachers] = useState<Teacher[]>([]);
    const [allSalaryGrades, setAllSalaryGrades] = useState<SalaryGrade[]>([]);
    
    // State for Attendance Sheet
    const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
    const [attendedLessons, setAttendedLessons] = useState<Set<string>>(new Set());

    const router = useRouter();

    const fetchSalary = useCallback(async (currentUser: FirebaseUser) => {
         const monthStart = startOfMonth(new Date());
         const salarySnap = await getDocs(query(
             collection(db, "transactions"), 
             where("type", "==", "manual_salary_calculation"),
             where("studentId", "==", `manual_salary_${currentUser.uid}`)
         ));
         const totalSalary = salarySnap.docs
             .map(doc => doc.data() as Transaction)
             .filter(transaction => isAfter(new Date(transaction.date), monthStart))
             .reduce((sum, transaction) => sum + transaction.amount, 0);
         setMonthlySalary(totalSalary);
    }, []);
    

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

            const [classesSnap, roomsSnap, studentsSnap, teachersSnap, salaryGradesSnap] = await Promise.all([
                 getDocs(query(collection(db, "classes"))),
                 getDocs(collection(db, "rooms")),
                 getDocs(collection(db, "students")),
                 getDocs(collection(db, "teachers")),
                 getDocs(collection(db, "salaryGrades"))
            ]);
            
            const studentsData = studentsSnap.docs.map(doc => doc.data() as Student);
            const allClassesData = classesSnap.docs.map(doc => {
                 const classStudents = studentsData.filter(s => s.classId === doc.id);
                 return {id: doc.id, ...doc.data() as Class, studentCount: classStudents.length}
            });

            const allRoomsData = roomsSnap.docs.map(doc => ({id: doc.id, ...doc.data() as Room}));
            
            const assignedClass = allClassesData.find(c => c.teacherId === teacher.id);
            if (assignedClass) {
                setTeacherClass(assignedClass);
            }
            
            setAllClasses(allClassesData);
            setAllRooms(allRoomsData);
            setAllTeachers(teachersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher)));
            setAllSalaryGrades(salaryGradesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade)));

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
                fetchSalary(currentUser);
            } else {
                router.push('/login');
            }
        });
        return () => unsubscribe();
    }, [fetchDashboardData, fetchSalary, router]);

    const handleLessonClick = useCallback((lesson: Lesson) => {
        setSelectedLesson(lesson);
    }, []);

    const handleAttendanceSaved = useCallback((lessonKey: string, lessonSalary: number) => {
        setAttendedLessons(prev => new Set(prev).add(lessonKey));
        setMonthlySalary(prev => prev + lessonSalary);
    }, []);
    
    const handleCloseAttendanceSheet = useCallback(() => {
        setSelectedLesson(null);
    }, []);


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

            
            {teacherData && (
                 <TeacherWeeklyTimetable
                    teacher={teacherData}
                    allClasses={allClasses}
                    allRooms={allRooms}
                    allSalaryGrades={allSalaryGrades}
                    onLessonClick={handleLessonClick}
                    attendedLessons={attendedLessons}
                />
            )}

            {selectedLesson && (
                 <AttendanceSheet
                    lesson={selectedLesson}
                    onClose={handleCloseAttendanceSheet}
                    onAttendanceSaved={handleAttendanceSaved}
                />
            )}
        </div>
    );
}

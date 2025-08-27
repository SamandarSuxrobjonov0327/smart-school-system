
"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Edit, Users, ArrowRight, Wallet, CalendarDays, BookOpen, Clock } from "lucide-react";
import { format, startOfMonth, getDay, isAfter, isBefore, set } from 'date-fns';

import { db, auth } from "@/lib/firebase";
import type { Teacher, Class, StudentGroup, TimetableEntry, Room } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords } from "@/lib/utils";
import { BirthdayNotification } from "@/components/dashboard/birthday-notification";
import { Button } from "@/components/ui/button";
import { EditMyProfileDialog } from "@/components/teachers/edit-my-profile-dialog";
import { StatCard } from "@/components/dashboard/stat-card";
import { TeacherWeeklyTimetable } from "@/components/teachers/teacher-weekly-timetable";
import { TakeAttendanceButton } from "@/components/teachers/take-attendance-button";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";
import { Lesson } from "@/components/teachers/take-attendance-button";

const dayMap = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const timeSlots = [ "08:20", "09:15", "10:10", "11:05", "12:50", "13:45", "14:40", "15:35" ];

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
    const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
    const [teacherGroups, setTeacherGroups] = useState<StudentGroup[]>([]);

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

            const todayStr = format(new Date(), 'yyyy-MM-dd');
            
            const [
                classesSnap, groupsSnap, timetableSnap, attendanceSnap, salaryGradesSnap, classesForSupervisionSnap, studentsSnap, roomsSnap
            ] = await Promise.all([
                getDocs(collection(db, "classes")),
                getDocs(query(collection(db, "studentGroups"), where("teacherId", "==", currentUser.uid))),
                getDocs(query(collection(db, "timetables"), where("teacherId", "==", currentUser.uid))),
                getDocs(query(collection(db, "attendance"), where("updatedBy", "==", currentUser.uid), where("date", "==", todayStr))),
                getDocs(collection(db, "salaryGrades")),
                getDocs(query(collection(db, "classes"), where("teacherId", "==", currentUser.uid))),
                getDocs(collection(db, "students")),
                getDocs(collection(db, "rooms")),
            ]);

            const allClassesData = classesSnap.docs.map(d => ({id: d.id, ...d.data()} as Class));
            const salaryGrades = salaryGradesSnap.docs.map(d => ({id: d.id, ...d.data()} as any));
            const allStudents = studentsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));
            const roomsData = roomsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Room));
            
            setAllClasses(allClassesData);
            setAllRooms(roomsData);
            
            const teacherTimetable = timetableSnap.docs.map(d => ({id: d.id, ...d.data()} as TimetableEntry));
            const teacherGroupData = groupsSnap.docs.map(d => ({id: d.id, ...d.data()} as StudentGroup));
            setTeacherGroups(teacherGroupData);

            if (!classesForSupervisionSnap.empty) {
                const classDoc = classesForSupervisionSnap.docs[0];
                const studentCount = allStudents.filter((s: any) => s.classId === classDoc.id).length;
                const classData = { id: classDoc.id, studentCount, ...classDoc.data() } as Class & { studentCount: number };
                setTeacherClass(classData);
            }

            const today = new Date();
            const dayName = dayMap[getDay(today)];
            const lessons: Lesson[] = [];
            
            teacherTimetable.filter(entry => entry.day === dayName).forEach(entry => {
                const lessonClass = allClassesData.find(c => c.id === entry.classId);
                if (lessonClass) {
                    lessons.push({
                        key: `${entry.classId}_${entry.period}`, startTime: timeSlots[entry.period - 1], period: entry.period,
                        subject: entry.subject, classOrGroupName: lessonClass.name, classId: entry.classId, teacherRate: salaryGrades.find((sg: any) => sg.id === teacher.salaryGradeId)?.rate || 0
                    });
                }
            });

            teacherGroupData.forEach(group => {
                (group.lessons || []).filter(l => l.day === dayName).forEach(lesson => {
                    lessons.push({
                        key: `${group.id}_1`, startTime: lesson.startTime, endTime: lesson.endTime, subject: group.subject,
                        classOrGroupName: group.name, groupId: group.id, teacherRate: salaryGrades.find((sg: any) => sg.id === teacher.salaryGradeId)?.rate || 0, groupType: group.type, groupLessons: group.lessons
                    });
                });
            });
            setDailyLessons(lessons.sort((a,b) => (a.startTime || '').localeCompare(b.startTime || '')));

            const attended = new Set<string>();
            attendanceSnap.forEach(doc => {
                const record = doc.data();
                const key = record.groupId ? `${record.groupId}_1` : `${record.classId}_${Object.keys(record.saveCounts || {})[0] || ''}`;
                if(key.split('_')[1]) attended.add(key);
            });
            setAttendedLessons(attended);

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
        setSelectedLesson(null);
        if(auth.currentUser) {
            fetchSalary(auth.currentUser);
        }
    };
    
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
                <>
                    <TeacherWeeklyTimetable
                        teacherId={teacherData.id}
                        allClasses={allClasses}
                        allRooms={allRooms}
                    />
                    <Card>
                        <CardHeader>
                             <CardTitle>Yuqori sinflar uchun guruh darslari</CardTitle>
                             <CardDescription>Sizning hafta davomidagi moslashuvchan guruh darslaringiz.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {teacherGroups.length === 0 ? (
                                <p className="text-muted-foreground">Sizga biriktirilgan guruhlar mavjud emas.</p>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {teacherGroups.map(group => (
                                    <div key={group.id} className="p-4 border rounded-lg space-y-2">
                                        <div className="flex justify-between items-start">
                                            <h4 className="font-bold">{capitalizeWords(group.name)}</h4>
                                            <div className="text-xs px-2 py-1 rounded-full bg-secondary text-secondary-foreground">{group.type === 'major' ? 'Asosiy' : "Majburiy"}</div>
                                        </div>
                                        <div className="text-sm text-muted-foreground flex items-center gap-2"><BookOpen className="h-4 w-4" /> {capitalizeWords(group.subject)}</div>
                                        <div className="text-sm text-muted-foreground flex items-center gap-2"><Users className="h-4 w-4" /> {group.studentIds?.length || 0} o'quvchi</div>
                                        <div className="border-t pt-2 mt-2 space-y-1">
                                            {(group.lessons || []).map((l, i) => (
                                                <div key={i} className="text-xs text-muted-foreground flex items-center gap-2">
                                                    <Clock className="h-3 w-3" />
                                                    <span>{l.day}: {l.startTime} - {l.endTime}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </>
            )}

            {selectedLesson && (
                <AttendanceSheet
                    lesson={selectedLesson}
                    onClose={() => handleAttendanceSaved(selectedLesson.key)}
                />
            )}
        </div>
    );
}

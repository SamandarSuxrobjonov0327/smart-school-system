
"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Edit, Users, ArrowRight, BookOpen, AlertTriangle, CalendarCheck, Wallet } from "lucide-react";
import { format, startOfMonth, getDay, isAfter, isBefore, set } from 'date-fns';

import { db, auth } from "@/lib/firebase";
import type { Teacher, Class, StudentGroup, TimetableEntry, SalaryGrade, Student, SchoolSettings, Room } from "@/lib/types";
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

const dayMap = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const timeSlots = [ "08:20", "09:15", "10:10", "11:05", "12:50", "13:45", "14:40", "15:35" ];

export default function TeacherDashboardPage() {
    const [teacherData, setTeacherData] = useState<Teacher | null>(null);
    const [teacherClass, setTeacherClass] = useState<Class | null>(null);
    const [dailyLessons, setDailyLessons] = useState<Lesson[]>([]);
    const [attendedLessons, setAttendedLessons] = useState<Set<string>>(new Set<string>());
    const [monthlySalary, setMonthlySalary] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
    const [allClasses, setAllClasses] = useState<Class[]>([]);
    const [allRooms, setAllRooms] = useState<Room[]>([]);
    const [isWeeklyTimetableVisible, setIsWeeklyTimetableVisible] = useState(false);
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

            const today = new Date();
            const todayStr = format(today, 'yyyy-MM-dd');
            const dayName = dayMap[getDay(today)];
            
            const [
                classesSnap, groupsSnap, timetableSnap, attendanceSnap, salaryGradesSnap, classesForSupervisionSnap, salaryTransactionsSnap, studentsSnap, settingsSnap, roomsSnap
            ] = await Promise.all([
                getDocs(collection(db, "classes")),
                getDocs(query(collection(db, "studentGroups"), where("teacherId", "==", currentUser.uid))),
                getDocs(query(collection(db, "timetables"), where("teacherId", "==", currentUser.uid))),
                getDocs(query(collection(db, "attendance"), where("updatedBy", "==", currentUser.uid), where("date", "==", todayStr))),
                getDocs(collection(db, "salaryGrades")),
                getDocs(query(collection(db, "classes"), where("teacherId", "==", currentUser.uid))),
                getDocs(query(collection(db, "transactions"), where("studentId", "==", `manual_salary_${currentUser.uid}`))),
                getDocs(collection(db, "students")),
                getDoc(doc(db, "schoolSettings", "main")),
                getDocs(collection(db, "rooms")),
            ]);

            const allClassesData = classesSnap.docs.map(d => ({id: d.id, ...d.data()} as Class));
            const salaryGrades = salaryGradesSnap.docs.map(d => ({id: d.id, ...d.data()} as SalaryGrade));
            const allStudents = studentsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Student));
            const currentSchoolSettings = settingsSnap.exists() ? settingsSnap.data() as SchoolSettings : null;
            const roomsData = roomsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Room));
            
            setAllClasses(allClassesData);
            setAllRooms(roomsData);
            setSchoolSettings(currentSchoolSettings);
            
            const teacherTimetable = timetableSnap.docs.map(d => ({id: d.id, ...d.data()} as TimetableEntry));
            const teacherGroupData = groupsSnap.docs.map(d => ({id: d.id, ...d.data()} as StudentGroup));

            if (!classesForSupervisionSnap.empty) {
                const classDoc = classesForSupervisionSnap.docs[0];
                const studentCount = allStudents.filter(s => s.classId === classDoc.id).length;
                const classData = { id: classDoc.id, studentCount, ...classDoc.data() } as Class & { studentCount: number };
                setTeacherClass(classData);
            }

            const lessonDurationMinutes = 45;

            const todayLessons: Lesson[] = [];
            teacherTimetable.filter(entry => entry.day === dayName).forEach(entry => {
                const lessonClass = allClassesData.find(c => c.id === entry.classId);
                if (lessonClass) {
                    const startTime = timeSlots[entry.period - 1];
                    const [hour, minute] = startTime.split(':').map(Number);
                    const endTimeDate = set(new Date(), { hours: hour, minutes: minute + lessonDurationMinutes, seconds: 0, milliseconds: 0 });

                    todayLessons.push({
                        key: `${entry.classId}_${entry.period}`, startTime, endTime: format(endTimeDate, 'HH:mm'), period: entry.period,
                        subject: entry.subject, classOrGroupName: lessonClass.name, classId: entry.classId, teacherRate: salaryGrades.find(sg => sg.id === teacher.salaryGradeId)?.rate || 0
                    });
                }
            });

            teacherGroupData.forEach(group => {
                (group.lessons || []).filter(l => l.day === dayName).forEach(lesson => {
                    todayLessons.push({
                        key: `${group.id}_1`, startTime: lesson.startTime, endTime: lesson.endTime, subject: group.subject,
                        classOrGroupName: group.name, groupId: group.id, teacherRate: salaryGrades.find(sg => sg.id === teacher.salaryGradeId)?.rate || 0, groupType: group.type, groupLessons: group.lessons
                    });
                });
            });
            
            setDailyLessons(todayLessons.sort((a,b) => a.startTime.localeCompare(b.startTime)));

            const attended = new Set<string>();
            attendanceSnap.forEach(doc => {
                const record = doc.data();
                const key = record.groupId ? `${record.groupId}_1` : `${record.classId}_${Object.keys(record.saveCounts || {})[0] || ''}`;
                if(key.split('_')[1]) attended.add(key);
            });
            setAttendedLessons(attended);
            
            const monthStart = startOfMonth(today);
            const salarySnap = await getDocs(query(collection(db, "transactions"), where("studentId", "==", `manual_salary_${currentUser.uid}`)));
            const totalSalary = salarySnap.docs
                .map(doc => doc.data())
                .filter(transaction => isAfter(new Date(transaction.date), monthStart))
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
    
    const handleAttendanceSaved = useCallback((lessonKey: string) => {
        setAttendedLessons(prev => new Set(prev).add(lessonKey));
        setSelectedLesson(null);
        // We only update the state, no full refetch to avoid re-renders.
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            if (currentUser) {
                fetchDashboardData(currentUser);
            } else {
                router.push('/login');
            }
        });
        return () => unsubscribe();
    }, [fetchDashboardData, router]);
    
    const missedLessons = useMemo(() => {
        const now = new Date();
        return dailyLessons.filter(lesson => {
            const [endHour, endMinute] = lesson.endTime.split(':').map(Number);
            const endTimeDate = set(now, { hours: endHour, minutes: endMinute, seconds: 0, milliseconds: 0 });
            return isAfter(now, endTimeDate) && !attendedLessons.has(lesson.key);
        });
    }, [dailyLessons, attendedLessons]);


    if (isLoading || !teacherData) {
        return (
            <div className="flex flex-col gap-8 p-4 md:p-8">
                <PageHeader title={<Skeleton className="h-8 w-48" />} />
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <Skeleton className="h-24 w-full" />
                </div>
                <Skeleton className="h-48 w-full" />
            </div>
        );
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
                    <CardTitle className="flex items-center gap-2"><CalendarCheck/> Bugungi dars jadvali</CardTitle>
                    <CardDescription>Davomat olish uchun joriy dars ustiga bosing. Dars tugaguncha davomat olishingiz mumkin.</CardDescription>
                </CardHeader>
                <CardContent>
                    {dailyLessons.length === 0 ? (
                        <p className="text-muted-foreground text-center py-8">Bugun sizda darslar mavjud emas.</p>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {dailyLessons.map(lesson => (
                                <TakeAttendanceButton
                                    key={lesson.key}
                                    lesson={lesson}
                                    isMissed={missedLessons.some(missed => missed.key === lesson.key)}
                                    attendedLessons={attendedLessons}
                                    onTakeAttendance={() => setSelectedLesson(lesson)}
                                />
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
            
            {teacherData.isFlexSchedule && (
                <Card>
                    <CardHeader>
                        <CardTitle>An'anaviy Haftalik Dars Jadvali</CardTitle>
                        <CardDescription>
                            To'liq dars jadvalingizni ko'rish yoki yashirish. Bu yerda faqat oddiy sinflardagi darslar ko'rsatiladi.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button 
                            onClick={() => setIsWeeklyTimetableVisible(!isWeeklyTimetableVisible)}
                            variant="outline"
                        >
                            {isWeeklyTimetableVisible ? "Jadvalni yopish" : "Haftalik jadvalni ko'rish"}
                        </Button>
                    </CardContent>
                </Card>
            )}
            
            {isWeeklyTimetableVisible && (
                 <TeacherWeeklyTimetable
                    teacherId={teacherData.id}
                    allClasses={allClasses}
                    allRooms={allRooms}
                />
            )}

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
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <p className="text-xs text-muted-foreground">{lesson.startTime} - {lesson.endTime}</p>
                                            <p className="font-semibold">{capitalizeWords(lesson.subject)}</p>
                                            <p className="text-sm">{capitalizeWords(lesson.classOrGroupName)}</p>
                                        </div>
                                    </div>
                                </div>
                             ))}
                        </div>
                    </CardContent>
                </Card>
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

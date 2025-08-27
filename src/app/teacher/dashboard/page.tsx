
"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Edit, Users, ArrowRight, BookOpen, AlertTriangle, CalendarCheck, Wallet, CheckCircle, Home } from "lucide-react";
import { format, startOfMonth, getDay, isAfter, isBefore, set, endOfMonth } from 'date-fns';

import { db, auth } from "@/lib/firebase";
import type { Teacher, Class, StudentGroup, TimetableEntry, SalaryGrade, Student, SchoolSettings, Room } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords, cn } from "@/lib/utils";
import { BirthdayNotification } from "@/components/dashboard/birthday-notification";
import { Button } from "@/components/ui/button";
import { EditMyProfileDialog } from "@/components/teachers/edit-my-profile-dialog";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { createNotification } from "@/ai/flows/create-notification";
import { StatCard } from "@/components/dashboard/stat-card";
import { TeacherWeeklyTimetable } from "@/components/teachers/teacher-weekly-timetable";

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
const timeSlots = [ "08:20", "09:15", "10:10", "11:05", "12:50", "13:45", "14:40", "15:35" ];
const DEFAULT_MAJOR_SUBJECT_FEE_PER_MONTH = 250000;


export default function TeacherDashboardPage() {
    const [teacherData, setTeacherData] = useState<Teacher | null>(null);
    const [teacherClass, setTeacherClass] = useState<Class | null>(null);
    const [dailyLessons, setDailyLessons] = useState<Lesson[]>([]);
    const [attendedLessons, setAttendedLessons] = useState<Set<string>>(new Set<string>());
    const [monthlySalary, setMonthlySalary] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedAttendance, setSelectedAttendance] = useState<(Lesson & { date: Date }) | null>(null);
    const [isAttendanceSheetOpen, setIsAttendanceSheetOpen] = useState(false);
    const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
    const [studentCounts, setStudentCounts] = useState<{ [key: string]: number }>({});
    const [weeklyTimetable, setWeeklyTimetable] = useState<TimetableEntry[]>([]);
    const [teacherGroups, setTeacherGroups] = useState<StudentGroup[]>([]);
    const [allClasses, setAllClasses] = useState<Class[]>([]);
    const [allRooms, setAllRooms] = useState<Room[]>([]);
    const [now, setNow] = useState(new Date());
    const [isWeeklyTimetableVisible, setIsWeeklyTimetableVisible] = useState(false);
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
            setWeeklyTimetable(teacherTimetable);
            setTeacherGroups(teacherGroupData);

            const counts: { [key: string]: number } = {};
            let totalStudentsSupervised = 0;
            classesForSupervisionSnap.forEach(classDoc => {
                const classStudents = allStudents.filter(s => s.classId === classDoc.id).length;
                totalStudentsSupervised += classStudents;
            });
            allClassesData.forEach(c => {
                counts[c.id] = allStudents.filter(s => s.classId === c.id).length;
            });
            teacherGroupData.forEach(g => {
                counts[g.id] = (g.studentIds || []).length;
            });
            setStudentCounts(counts);

            const teacherRate = salaryGrades.find(sg => sg.id === teacher.salaryGradeId)?.rate || 0;

            if (!classesForSupervisionSnap.empty) {
                const classDoc = classesForSupervisionSnap.docs[0];
                const classData = { id: classDoc.id, studentCount: counts[classDoc.id] || 0, ...classDoc.data() } as Class & { studentCount: number };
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
                        key: `${entry.classId}_${entry.period}`, startTime, endTime: format(endTimeDate, 'HH:mm'),
                        subject: entry.subject, classOrGroupName: lessonClass.name, classId: entry.classId, teacherRate
                    });
                }
            });

            teacherGroupData.forEach(group => {
                (group.lessons || []).filter(l => l.day === dayName).forEach(lesson => {
                    todayLessons.push({
                        key: `${group.id}_1`, startTime: lesson.startTime, endTime: lesson.endTime, subject: group.subject,
                        classOrGroupName: group.name, groupId: group.id, teacherRate, groupType: group.type, groupLessons: group.lessons
                    });
                });
            });

            todayLessons.sort((a,b) => a.startTime.localeCompare(b.startTime));
            setDailyLessons(todayLessons);

            const attended = new Set<string>();
            attendanceSnap.forEach(doc => {
                const record = doc.data();
                const key = record.groupId ? `${record.groupId}_1` : `${record.classId}_${Object.keys(record.saveCounts || {})[0] || ''}`;
                if(key.split('_')[1]) attended.add(key);
            });
            setAttendedLessons(attended);
            
            const monthStart = startOfMonth(today);
            
             const salaryQuery = query(collection(db, "transactions"), 
                where("studentId", "==", `manual_salary_${currentUser.uid}`)
            );
            const salarySnap = await getDocs(salaryQuery);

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

    // This useEffect handles missed lesson checks and notifications.
    // It runs only when dailyLessons or attendedLessons change.
    useEffect(() => {
        if (!teacherData || dailyLessons.length === 0) return;
        
        const checkMissedLessons = async () => {
            for (const lesson of dailyLessons) {
                const [endHour, endMinute] = lesson.endTime.split(':').map(Number);
                const endTimeDate = set(new Date(), { hours: endHour, minutes: endMinute, seconds: 0, milliseconds: 0 });
                
                if (isAfter(new Date(), endTimeDate) && !attendedLessons.has(lesson.key)) {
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
                        await createNotification({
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
                        });
                    }
                }
            }
        }
        checkMissedLessons();
    }, [dailyLessons, attendedLessons, teacherData]);


    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            if (currentUser) {
                fetchDashboardData(currentUser);
            } else {
                router.push('/login');
            }
        });

        const timer = setInterval(() => setNow(new Date()), 60 * 1000); // Update every minute

        return () => {
            unsubscribe();
            clearInterval(timer);
        }
    }, [fetchDashboardData, router]);
    
    const handleLessonClick = useCallback((lesson: Lesson) => {
        const [startHour, startMinute] = lesson.startTime.split(':').map(Number);
        const [endHour, endMinute] = lesson.endTime.split(':').map(Number);
        const currentTime = new Date();
        const startTime = set(currentTime, { hours: startHour, minutes: startMinute, seconds: 0, milliseconds: 0 });
        const endTime = set(currentTime, { hours: endHour, minutes: endMinute, seconds: 0, milliseconds: 0 });

        if (isAfter(currentTime, startTime) && isBefore(currentTime, endTime)) {
            setSelectedAttendance({ ...lesson, date: currentTime });
            setIsAttendanceSheetOpen(true);
        }
    }, []);
    
    const handleAttendanceSaved = useCallback(() => {
       if (auth.currentUser) {
            fetchDashboardData(auth.currentUser);
       }
       setIsAttendanceSheetOpen(false);
       setSelectedAttendance(null);
    }, [fetchDashboardData]);

    const isCurrentLesson = useCallback((lesson: Lesson): boolean => {
        const [startHour, startMinute] = lesson.startTime.split(':').map(Number);
        const [endHour, endMinute] = lesson.endTime.split(':').map(Number);
        const startTime = set(now, { hours: startHour, minutes: startMinute, seconds: 0, milliseconds: 0 });
        const endTime = set(now, { hours: endHour, minutes: endMinute, seconds: 0, milliseconds: 0 });
        return isAfter(now, startTime) && isBefore(now, endTime);
    }, [now]);
    
    const calculateLessonSalary = useCallback((lesson: Lesson, studentCount: number): number => {
        if (lesson.groupType === 'compulsory') {
            return studentCount * lesson.teacherRate;
        }

        if (lesson.groupType === 'major' && lesson.groupLessons && lesson.groupLessons.length > 0) {
            const date = new Date();
            const monthStart = startOfMonth(date);
            const monthEnd = endOfMonth(date);
            const weekDaysInUz = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            const majorSubjectFee = schoolSettings?.majorSubjectFee || DEFAULT_MAJOR_SUBJECT_FEE_PER_MONTH;

            let totalLessonsInMonth = 0;
            let currentDate = new Date(monthStart);
            while(currentDate <= monthEnd) {
                const dayName = weekDaysInUz[getDay(currentDate)];
                const lessonsOnThisDay = lesson.groupLessons.filter(l => l.day === dayName).length;
                totalLessonsInMonth += lessonsOnThisDay;
                currentDate.setDate(currentDate.getDate() + 1);
            }

            if (totalLessonsInMonth === 0) return 0;
            
            const feePerLessonPerStudent = majorSubjectFee / totalLessonsInMonth;
            return Math.round(feePerLessonPerStudent * studentCount);
        }

        // Default for regular classes
        return studentCount * lesson.teacherRate;
    }, [schoolSettings]);

    const missedLessons = useMemo(() => {
        return dailyLessons.filter(lesson => {
            const [endHour, endMinute] = lesson.endTime.split(':').map(Number);
            const endTimeDate = set(now, { hours: endHour, minutes: endMinute, seconds: 0, milliseconds: 0 });
            return isAfter(now, endTimeDate) && !attendedLessons.has(lesson.key);
        });
    }, [dailyLessons, attendedLessons, now]);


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
                            {dailyLessons.map(lesson => {
                                const isCurrent = isCurrentLesson(lesson);
                                const isAttended = attendedLessons.has(lesson.key);
                                const isMissed = missedLessons.some(missed => missed.key === lesson.key);

                                return (
                                    <Button
                                        key={lesson.key}
                                        variant={isCurrent ? "default" : isAttended ? "outline" : "secondary"}
                                        className={cn("h-auto p-4 text-left flex flex-col items-start justify-start relative",
                                            isMissed && "border-destructive hover:bg-destructive/10"
                                        )}
                                        onClick={() => handleLessonClick(lesson)}
                                        disabled={!isCurrent || isAttended}
                                    >
                                        {isAttended && <div className="absolute top-2 right-2 p-1 bg-green-500 rounded-full text-white"><CheckCircle className="h-4 w-4"/></div>}
                                        {isMissed && <div className="absolute top-2 right-2 p-1 bg-destructive rounded-full text-white"><AlertTriangle className="h-4 w-4"/></div>}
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
            
            {teacherGroups.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Yuqori sinflar uchun guruh darslari</CardTitle>
                        <CardDescription>
                            Sizning hafta davomidagi moslashuvchan dars jadvalingiz.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {teacherGroups.map(group => (
                            <div key={group.id} className="p-4 rounded-lg border">
                                <h3 className="font-bold">{capitalizeWords(group.name)}</h3>
                                <p className="text-sm text-primary font-semibold">{capitalizeWords(group.subject)}</p>
                                <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                                {(group.lessons || []).map(lesson => {
                                    const room = lesson.roomId ? allRooms.find(r => r.id === lesson.roomId) : null;
                                    return (
                                        <div key={`${lesson.day}-${lesson.startTime}`} className="flex justify-between items-center">
                                            <span>{lesson.day}, {lesson.startTime} - {lesson.endTime}</span>
                                            {room && <span className="flex items-center gap-1.5"><Home className="h-4 w-4" /> {room.number}</span>}
                                        </div>
                                    )
                                })}
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}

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
            
            {isWeeklyTimetableVisible && (
                 <TeacherWeeklyTimetable
                    regularTimetable={weeklyTimetable}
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
                             {missedLessons.map(lesson => {
                                const studentId = lesson.classId || lesson.groupId;
                                const studentCount = studentId ? studentCounts[studentId] || 0 : 0;
                                const potentialSalary = calculateLessonSalary(lesson, studentCount);

                                return (
                                    <div key={lesson.key} className="p-3 rounded-lg bg-secondary">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="text-xs text-muted-foreground">{lesson.startTime} - {lesson.endTime}</p>
                                                <p className="font-semibold">{capitalizeWords(lesson.subject)}</p>
                                                <p className="text-sm">{capitalizeWords(lesson.classOrGroupName)}</p>
                                            </div>
                                            {potentialSalary > 0 && (
                                                <div className="text-right">
                                                    <p className="text-sm font-semibold text-destructive">-{potentialSalary.toLocaleString('uz-UZ')}</p>
                                                    <p className="text-xs text-muted-foreground">so'm</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )
                             })}
                        </div>
                    </CardContent>
                </Card>
            )}

            <Dialog open={isAttendanceSheetOpen} onOpenChange={setIsAttendanceSheetOpen}>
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

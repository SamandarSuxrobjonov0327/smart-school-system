"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, collection, query, getDocs, where, addDoc, serverTimestamp, onSnapshot } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Edit, Users, ArrowRight, Wallet, AlertTriangle, FileWarning, CalendarX2 } from "lucide-react";
import { isAfter, startOfMonth, format, set, getDay, isToday } from 'date-fns';

import { db, auth } from "@/lib/firebase";
import type { Teacher, Class, Room, SalaryGrade, Transaction, StudentGroup, TimetableEntry, Notification } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords } from "@/lib/utils";
import { BirthdayNotification } from "@/components/dashboard/birthday-notification";
import { Button } from "@/components/ui/button";
import { EditMyProfileDialog } from "@/components/teachers/edit-my-profile-dialog";
import { StatCard } from "@/components/dashboard/stat-card";
import { TeacherWeeklyTimetable } from "@/components/teachers/teacher-weekly-timetable";
import { TeacherGroupTimetable } from "@/components/teachers/teacher-group-timetable";
import type { Lesson } from "@/components/teachers/teacher-weekly-timetable";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";
import { useToast } from "@/hooks/use-toast";
import { createNotification } from "@/ai/flows/create-notification";
import { attendanceReasoning } from "@/ai/flows/attendance-reasoning";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const timeSlotsEnd = [
    "09:05", "10:00", "10:55", "11:50",
    "13:35", "14:30", "15:25", "16:20"
];
const dayMap = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function TeacherDashboardPage() {
    const [teacherData, setTeacherData] = useState<Teacher | null>(null);
    const [teacherClass, setTeacherClass] = useState<Class | null>(null);
    const [teacherGroups, setTeacherGroups] = useState<StudentGroup[]>([]);
    const [monthlySalary, setMonthlySalary] = useState(0);
    const [unaccountedLessons, setUnaccountedLessons] = useState<Notification[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [allClasses, setAllClasses] = useState<(Class & { studentCount: number })[]>([]);
    const [allRooms, setAllRooms] = useState<Room[]>([]);
    const [allSalaryGrades, setAllSalaryGrades] = useState<SalaryGrade[]>([]);
    
    const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
    const [attendedLessons, setAttendedLessons] = useState<Set<string>>(new Set());
    const [notifiedLessons, setNotifiedLessons] = useState<Set<string>>(new Set());
    const { toast } = useToast();

    const router = useRouter();
    
    const handleMissedAttendanceNotification = useCallback(async (lesson: Lesson, teacher: Teacher) => {
        setNotifiedLessons(prev => new Set(prev).add(lesson.key));
        
        try {
             // We don't need the reasoning anymore for this flow, but the action is what matters.
             // The reasoning can be simplified or removed from the flow if not needed elsewhere.
            await attendanceReasoning({
                teacherId: teacher.id,
                studentId: 'N/A', // Not applicable for a whole missed lesson
                lessonTime: lesson.startTime,
                absenceReason: 'Teacher not present'
            });

            await createNotification({
                title: `O'qituvchi davomat qilmadi: ${capitalizeWords(teacher.lastName)}`,
                description: `${capitalizeWords(teacher.firstName)} ${capitalizeWords(teacher.lastName)} ${format(new Date(), 'dd.MM.yyyy')} sanasidagi darsga davomat qilmadi.`,
                type: 'alert', // This type will be queried by the new admin page
                read: false, // Unread by default, admin action will mark it as read
                userId: null, // Admin-facing notification
                metadata: {
                    teacherId: teacher.id,
                    classId: lesson.classId,
                    date: format(new Date(), 'yyyy-MM-dd'),
                    period: lesson.period,
                    subject: lesson.subject,
                    missedSalary: lesson.salary,
                }
            });
            
        } catch (error) {
            console.error("Error creating missed attendance notification:", error);
            // Revert state if API call fails
            setNotifiedLessons(prev => {
                const newSet = new Set(prev);
                newSet.delete(lesson.key);
                return newSet;
            });
        }
    }, []);

    useEffect(() => {
        const fetchDashboardData = async (currentUser: FirebaseUser) => {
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

                const [
                    classesSnap, roomsSnap, studentsSnap, salaryGradesSnap, 
                    groupsSnap, attendanceSnap, timetableSnap
                ] = await Promise.all([
                     getDocs(query(collection(db, "classes"))),
                     getDocs(collection(db, "rooms")),
                     getDocs(collection(db, "students")),
                     getDocs(collection(db, "salaryGrades")),
                     getDocs(query(collection(db, "studentGroups"), where("teacherId", "==", currentUser.uid))),
                     getDocs(query(collection(db, "attendance"), where("updatedBy", "==", currentUser.uid), where("date", "==", format(new Date(), 'yyyy-MM-dd')))),
                     getDocs(query(collection(db, "timetables"), where("teacherId", "==", currentUser.uid))),
                ]);
                
                const attendedLessonKeys = new Set<string>();
                attendanceSnap.forEach(docSnap => {
                    const data = docSnap.data();
                    if(data.groupId && data.saveCounts && Object.keys(data.saveCounts).length > 0) {
                        const group = groupsSnap.docs.find(g => g.id === data.groupId)?.data() as StudentGroup | undefined;
                        const lessonForDay = group?.lessons.find(l => l.day === format(new Date(), 'EEEE'));
                        if(lessonForDay) {
                            attendedLessonKeys.add(`${group?.id}_${lessonForDay.day}_${lessonForDay.startTime}`);
                        }
                    } else if (data.classId) {
                         const lessonKey = `${data.classId}_${data.date}_${Object.keys(data.saveCounts || {})[0]}`;
                         attendedLessonKeys.add(lessonKey);
                    }
                });
                setAttendedLessons(attendedLessonKeys);

                const studentsData = studentsSnap.docs.map(doc => doc.data());
                const allClassesData = classesSnap.docs.map(doc => {
                     const classStudents = studentsData.filter(s => s.classId === doc.id);
                     return {id: doc.id, ...doc.data() as Class, studentCount: classStudents.length}
                });
                const gradesData = salaryGradesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));

                setAllClasses(allClassesData);
                setAllRooms(roomsSnap.docs.map(doc => ({id: doc.id, ...doc.data() as Room})));
                setTeacherClass(allClassesData.find(c => c.teacherId === teacher.id) || null);
                setAllSalaryGrades(gradesData);
                setTeacherGroups(groupsSnap.docs.map(doc => ({id: doc.id, ...doc.data()} as StudentGroup)));

                const teacherRate = gradesData.find(g => g.id === teacher.salaryGradeId)?.rate || 0;
                const todayName = dayMap[getDay(new Date())];
                const now = new Date();
                
                timetableSnap.docs.forEach(entryDoc => {
                    const entry = entryDoc.data() as TimetableEntry;
                    const lessonKey = entryDoc.id; 
                    if (entry.day === todayName && !notifiedLessons.has(lessonKey) && !attendedLessonKeys.has(lessonKey)) {
                        const [endHour, endMinute] = timeSlotsEnd[entry.period - 1].split(':').map(Number);
                        const endTime = set(now, { hours: endHour, minutes: endMinute });

                        if (isAfter(now, endTime)) {
                             const studentCount = allClassesData.find(c => c.id === entry.classId)?.studentCount || 0;
                            const lesson: Lesson = {
                                key: lessonKey, subject: entry.subject, classId: entry.classId, classOrGroupName: "",
                                startTime: timeSlotsEnd[entry.period -1], endTime: "", period: entry.period, teacherRate: teacherRate, 
                                salary: studentCount * teacherRate,
                            };
                             handleMissedAttendanceNotification(lesson, teacher);
                        }
                    }
                });
                
                groupsSnap.docs.forEach(groupDoc => {
                    const group = groupDoc.data() as StudentGroup;
                    (group.lessons || []).forEach(lessonEntry => {
                        const lessonKey = `${groupDoc.id}_${lessonEntry.day}_${lessonEntry.startTime}`;
                        if (lessonEntry.day === todayName && !notifiedLessons.has(lessonKey) && !attendedLessons.has(lessonKey)) {
                            const [endHour, endMinute] = lessonEntry.endTime.split(':').map(Number);
                            const endTime = set(now, { hours: endHour, minutes: endMinute });

                            if (isAfter(now, endTime)) {
                                 const studentCount = group.studentIds?.length || 0;
                                const lesson: Lesson = {
                                    key: lessonKey, subject: group.subject, groupId: groupDoc.id, classOrGroupName: "",
                                    startTime: lessonEntry.startTime, endTime: lessonEntry.endTime, teacherRate: teacherRate, 
                                    salary: studentCount * teacherRate
                                };
                                handleMissedAttendanceNotification(lesson, teacher);
                            }
                        }
                    });
                });

            } catch (error) {
                console.error("Error fetching dashboard data:", error);
            } finally {
                setIsLoading(false);
            }
        };

        const fetchSalary = async (currentUser: FirebaseUser) => {
            const salarySnap = await getDocs(query(collection(db, "transactions"), where("type", "==", "manual_salary_calculation"), where("studentId", "==", `manual_salary_${currentUser.uid}`)));
             const salaryThisMonth = salarySnap.docs
                .map(doc => doc.data() as Transaction)
                .filter(transaction => isAfter(new Date(transaction.date), startOfMonth(new Date())))
                .reduce((sum, transaction) => sum + transaction.amount, 0);
            setMonthlySalary(salaryThisMonth);
        }

        const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
            if (currentUser) {
                fetchDashboardData(currentUser);
                fetchSalary(currentUser);

                const q = query(
                    collection(db, "transactions"), 
                    where("type", "==", "manual_salary_calculation"), 
                    where("studentId", "==", `manual_salary_${currentUser.uid}`)
                );
                const unsubscribeSalary = onSnapshot(q, () => {
                   fetchSalary(currentUser);
                });
                
                const qAlerts = query(
                    collection(db, "notifications"),
                    where("type", "==", "alert"),
                    where("metadata.teacherId", "==", currentUser.uid),
                    where("read", "==", false)
                );
                const unsubscribeAlerts = onSnapshot(qAlerts, (snapshot) => {
                    const lessons = snapshot.docs.map(doc => ({id: doc.id, ...doc.data()} as Notification))
                        .sort((a,b) => (b.createdAt as any).toDate() - (a.createdAt as any).toDate());
                    setUnaccountedLessons(lessons);
                });

                return () => {
                    unsubscribeSalary();
                    unsubscribeAlerts();
                };
            } else {
                router.push('/login');
            }
        });

        return () => {
            unsubscribeAuth();
        };
    }, [router, handleMissedAttendanceNotification, notifiedLessons]);

    const totalMissedSalary = useMemo(() => {
        return unaccountedLessons.reduce((sum, lesson) => sum + (lesson.metadata?.missedSalary || 0), 0);
    }, [unaccountedLessons]);
    
    const getClassName = (classId: string | undefined | null) => {
        if (!classId) return "Guruh darsi";
        const foundClass = allClasses.find(c => c.id === classId);
        return foundClass ? capitalizeWords(foundClass.name) : "Noma'lum sinf";
    }

    const handleLessonClick = useCallback((lesson: Lesson) => {
        const now = new Date();
        const [startHour, startMinute] = lesson.startTime.split(':').map(Number);
        const startTime = set(now, { hours: startHour, minutes: startMinute });
        
        if (notifiedLessons.has(lesson.key)) {
            toast({
                variant: 'destructive',
                title: "Vaqt o'tib ketgan",
                description: "Bu darsga davomat olish muddati tugagan va bu haqda ma'muriyatga xabar berilgan."
            });
            return;
        }

        if (isAfter(now, startTime)) {
            setSelectedLesson(lesson);
        } else {
            toast({
                variant: 'default',
                title: "Dars hali boshlanmadi",
                description: "Davomatni faqat dars vaqtida yoki darsdan keyin olishingiz mumkin."
            });
        }
    }, [toast, notifiedLessons]);

    const handleAttendanceSaved = useCallback((lessonKey: string) => {
        setAttendedLessons(prev => new Set(prev).add(lessonKey));
    }, []);
    
    const handleCloseAttendanceSheet = useCallback(() => {
        setSelectedLesson(null);
    }, []);
    
    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={isLoading ? <Skeleton className="h-8 w-48"/> : `Xush kelibsiz, ${capitalizeWords(teacherData?.firstName || '')}!`}>
                 {teacherData && <EditMyProfileDialog teacher={teacherData} onProfileUpdated={() => auth.currentUser && onAuthStateChanged(auth, u => u && fetchDashboardData(u))}>
                    <Button>
                        <Edit className="mr-2 h-4 w-4" />
                        Profilni tahrirlash
                    </Button>
                </EditMyProfileDialog>}
            </PageHeader>
            <BirthdayNotification />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <StatCard
                    title="Shu oydagi jami hisoblangan maoshingiz"
                    value={isLoading ? <Skeleton className="h-8 w-32" /> : `${monthlySalary.toLocaleString('uz-UZ')} so'm`}
                    icon={Wallet}
                    cardClassName="bg-green-100 dark:bg-green-900/50 border-green-500/50"
                />
                 <Card className="bg-red-100 dark:bg-red-900/50 border-red-500/50">
                    <CardHeader>
                        <StatCard
                            title="Hisoblanmagan darslar uchun jami summa"
                            value={isLoading ? <Skeleton className="h-8 w-32" /> : `${totalMissedSalary.toLocaleString('uz-UZ')} so'm`}
                            icon={FileWarning}
                            description="O'z vaqtida davomat olinmagan darslar"
                        />
                    </CardHeader>
                    {unaccountedLessons.length > 0 && (
                        <CardContent>
                            <h4 className="font-semibold mb-2 text-sm">Batafsil ro'yxat:</h4>
                            <ScrollArea className="h-40">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Sana</TableHead>
                                            <TableHead>Fan</TableHead>
                                            <TableHead>Sinf/Guruh</TableHead>
                                            <TableHead className="text-right">Summa</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {unaccountedLessons.map(lesson => (
                                            <TableRow key={lesson.id}>
                                                <TableCell>{lesson.metadata?.date}</TableCell>
                                                <TableCell>{capitalizeWords(lesson.metadata?.subject || '')}</TableCell>
                                                <TableCell><Badge variant="secondary">{getClassName(lesson.metadata?.classId)}</Badge></TableCell>
                                                <TableCell className="text-right font-semibold text-destructive">
                                                   - {(lesson.metadata?.missedSalary || 0).toLocaleString('uz-UZ')}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </ScrollArea>
                        </CardContent>
                    )}
                </Card>
            </div>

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
                            <a href={`/classes/${teacherClass.id}`}>
                                Sinfni ko'rish
                                <ArrowRight className="ml-2 h-4 w-4" />
                            </a>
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
            
            {teacherData && teacherGroups.length > 0 && teacherGroups.some(g => g.lessons && g.lessons.length > 0) && (
                <TeacherGroupTimetable
                    teacher={teacherData}
                    groups={teacherGroups}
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

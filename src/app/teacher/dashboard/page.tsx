
"use client";

import { useEffect, useState, useCallback } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, collection, query, getDocs, where, addDoc, serverTimestamp } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Edit, Users, ArrowRight, Wallet, AlertTriangle } from "lucide-react";
import { isAfter, startOfMonth, format, set, getDay, isToday } from 'date-fns';

import { db, auth } from "@/lib/firebase";
import type { Teacher, Class, Room, SalaryGrade, Transaction, StudentGroup, TimetableEntry } from "@/lib/types";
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
    const [isLoading, setIsLoading] = useState(true);
    const [allClasses, setAllClasses] = useState<(Class & { studentCount: number })[]>([]);
    const [allRooms, setAllRooms] = useState<Room[]>([]);
    const [allSalaryGrades, setAllSalaryGrades] = useState<SalaryGrade[]>([]);
    
    // State for Attendance Sheet
    const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
    const [attendedLessons, setAttendedLessons] = useState<Set<string>>(new Set());
    const [notifiedLessons, setNotifiedLessons] = useState<Set<string>>(new Set());
    const { toast } = useToast();

    const router = useRouter();

    const handleMissedAttendanceNotification = useCallback(async (lesson: Lesson, teacher: Teacher) => {
        if (notifiedLessons.has(lesson.key) || !teacher) {
            return;
        }

        try {
            const { flagForReview } = await attendanceReasoning({
                teacherId: teacher.id,
                studentId: 'N/A',
                lessonTime: lesson.startTime,
                absenceReason: 'Teacher not present'
            });

            if (flagForReview) {
                await createNotification({
                    title: `Davomat olinmadi: ${capitalizeWords(teacher.lastName)}`,
                    description: `${capitalizeWords(teacher.firstName)} ${capitalizeWords(teacher.lastName)} ${format(new Date(), 'dd.MM.yyyy')} sanasidagi darsga davomat qilmadi. Maosh hisoblanmadi.`,
                    type: 'alert',
                    metadata: {
                        teacherId: teacher.id,
                        classId: lesson.classId,
                        date: format(new Date(), 'yyyy-MM-dd'),
                        period: lesson.period,
                        subject: lesson.subject,
                    }
                });
                setNotifiedLessons(prev => new Set(prev).add(lesson.key));
                 toast({
                    variant: 'destructive',
                    title: "Dars o'tkazib yuborildi!",
                    description: `Siz ${lesson.subject} darsiga davomat olishga ulgurmadingiz. Bu haqida ma'muriyatga xabar berildi.`,
                });
            }
        } catch (error) {
            console.error("Error creating missed attendance notification:", error);
        }
    }, [notifiedLessons, toast]);

    const fetchSalary = useCallback(async (currentUser: FirebaseUser) => {
         const monthStart = startOfMonth(new Date());
         const salarySnap = await getDocs(query(
             collection(db, "transactions"), 
             where("type", "==", "manual_salary_calculation"),
             where("studentId", "==", `manual_salary_${currentUser.uid}`)
         ));
         
         const salaryThisMonth = salarySnap.docs
             .map(doc => doc.data() as Transaction)
             .filter(transaction => isAfter(new Date(transaction.date), monthStart))
             .reduce((sum, transaction) => sum + transaction.amount, 0);

         setMonthlySalary(salaryThisMonth);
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

            const [classesSnap, roomsSnap, studentsSnap, salaryGradesSnap, groupsSnap, attendanceSnap, timetableSnap] = await Promise.all([
                 getDocs(query(collection(db, "classes"))),
                 getDocs(collection(db, "rooms")),
                 getDocs(collection(db, "students")),
                 getDocs(collection(db, "salaryGrades")),
                 getDocs(query(collection(db, "studentGroups"), where("teacherId", "==", currentUser.uid))),
                 getDocs(query(collection(db, "attendance"), where("updatedBy", "==", currentUser.uid), where("date", "==", format(new Date(), 'yyyy-MM-dd')))),
                 getDocs(query(collection(db, "timetables"), where("teacherId", "==", currentUser.uid)))
            ]);
            
            const attendedLessonKeys = new Set<string>();
            attendanceSnap.forEach(docSnap => {
                const data = docSnap.data();
                const lessonKey = data.classId ? `${data.classId}_${data.date}_${Object.keys(data.saveCounts || {})[0]}` : docSnap.id;
                
                if(data.groupId && data.saveCounts && Object.keys(data.saveCounts).length > 0) {
                     const group = groupsSnap.docs.find(g => g.id === data.groupId)?.data() as StudentGroup | undefined;
                     const lessonForDay = group?.lessons.find(l => l.day === format(new Date(), 'EEEE'));
                     if(lessonForDay) {
                        attendedLessonKeys.add(`${group?.id}_${lessonForDay.day}_${lessonForDay.startTime}`);
                     }
                } else if (data.classId) {
                     attendedLessonKeys.add(data.id);
                }
            });
            setAttendedLessons(attendedLessonKeys);

            const studentsData = studentsSnap.docs.map(doc => doc.data() as any);
            const allClassesData = classesSnap.docs.map(doc => {
                 const classStudents = studentsData.filter(s => s.classId === doc.id);
                 return {id: doc.id, ...doc.data() as Class, studentCount: classStudents.length}
            });

            const allRoomsData = roomsSnap.docs.map(doc => ({id: doc.id, ...doc.data() as Room}));
            
            const assignedClass = allClassesData.find(c => c.teacherId === teacher.id);
            if (assignedClass) {
                setTeacherClass(assignedClass);
            }
            
            const gradesData = salaryGradesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));
            setAllSalaryGrades(gradesData);
            
            const teacherRate = gradesData.find(g => g.id === teacher.salaryGradeId)?.rate || 0;
            const todayName = dayMap[getDay(new Date())];
            const now = new Date();

            // Auto-check for missed regular lessons
            timetableSnap.docs.forEach(entryDoc => {
                const entry = entryDoc.data() as TimetableEntry;
                if (entry.day === todayName) {
                    const [endHour, endMinute] = timeSlotsEnd[entry.period - 1].split(':').map(Number);
                    const endTime = set(now, { hours: endHour, minutes: endMinute });

                    if (isAfter(now, endTime) && !attendedLessonKeys.has(entry.id)) {
                        const lesson: Lesson = {
                            key: entry.id, subject: entry.subject, classId: entry.classId, classOrGroupName: "",
                            startTime: timeSlotsEnd[entry.period -1], endTime: "", period: entry.period, teacherRate: teacherRate, salary: 0,
                        };
                         handleMissedAttendanceNotification(lesson, teacher);
                    }
                }
            });
            
            // Auto-check for missed group lessons
             groupsSnap.docs.forEach(groupDoc => {
                const group = groupDoc.data() as StudentGroup;
                (group.lessons || []).forEach(lessonEntry => {
                    if (lessonEntry.day === todayName) {
                        const [endHour, endMinute] = lessonEntry.endTime.split(':').map(Number);
                        const endTime = set(now, { hours: endHour, minutes: endMinute });
                        const lessonKey = `${groupDoc.id}_${lessonEntry.day}_${lessonEntry.startTime}`;

                        if (isAfter(now, endTime) && !attendedLessonKeys.has(lessonKey)) {
                            const lesson: Lesson = {
                                key: lessonKey, subject: group.subject, groupId: groupDoc.id, classOrGroupName: "",
                                startTime: lessonEntry.startTime, endTime: lessonEntry.endTime, teacherRate: teacherRate, salary: 0,
                            };
                            handleMissedAttendanceNotification(lesson, teacher);
                        }
                    }
                });
             });


            setAllClasses(allClassesData);
            setAllRooms(allRoomsData);
            
            const groupData = groupsSnap.docs.map(doc => ({id: doc.id, ...doc.data()} as StudentGroup));
            setTeacherGroups(groupData);

        } catch (error) {
            console.error("Error fetching user data:", error);
            if ((error as any).code === 'permission-denied' || (error as any).code === 'unauthenticated') {
                router.push('/login');
            }
        } finally {
            setIsLoading(false);
        }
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
    }, [router]);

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

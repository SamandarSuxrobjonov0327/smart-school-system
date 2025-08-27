"use client";

import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { Banknote, BookOpen, Edit, Home, School, User as UserIcon, Users, AlertTriangle, CheckCircle, ChevronDown } from "lucide-react";
import { startOfMonth, endOfMonth, format, getDay, eachDayOfInterval, isBefore, setHours, setMinutes, addMinutes } from 'date-fns';
import { uz } from 'date-fns/locale';

import { db, auth } from "@/lib/firebase";
import type { Teacher, Class, TimetableEntry, Student, SalaryGrade, AttendanceRecord, Transaction, Room, StudentGroup } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords, cn } from "@/lib/utils";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";
import { createNotification } from "@/ai/flows/create-notification";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { BirthdayNotification } from "@/components/dashboard/birthday-notification";
import { EditMyProfileDialog } from "@/components/teachers/edit-my-profile-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";


const timeSlots = [
    "08:20", "09:15", "10:10", "11:05",
    "12:50", "13:45", "14:40", "15:35"
];
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dayMap = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LESSON_DURATION_MINUTES = 45;


type MissedLessonWithStatus = TimetableEntry & { date: Date; exceptionGranted: boolean; potentialSalary: number; };

export default function TeacherDashboardPage() {
    const [user, setUser] = useState<FirebaseUser | null>(null);
    const [teacherData, setTeacherData] = useState<Teacher | null>(null);
    const [myClass, setMyClass] = useState<Class | null>(null);
    const [allClasses, setAllClasses] = useState<Class[]>([]);
    const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [rooms, setRooms] = useState<Room[]>([]);
    const [studentGroups, setStudentGroups] = useState<StudentGroup[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [currentMonthSalary, setCurrentMonthSalary] = useState(0);
    const [teacherRate, setTeacherRate] = useState(0);
    
    const [now, setNow] = useState(new Date());
    const [isAttendanceDialogOpen, setIsAttendanceDialogOpen] = useState(false);
    const [selectedAttendance, setSelectedAttendance] = useState<{ classId?: string; groupId?: string, date: Date; period: number, groupType?: 'major' | 'compulsory', groupLessons?: StudentGroup['lessons'] } | null>(null);
    const [missedLessons, setMissedLessons] = useState<MissedLessonWithStatus[]>([]);
    
    const notifiedLessonsRef = useRef<Set<string>>(new Set());
    
    const totalMissedSalary = useMemo(() => {
        return missedLessons.filter(l => !l.exceptionGranted).reduce((sum, lesson) => sum + lesson.potentialSalary, 0);
    }, [missedLessons]);

    // Timer effect
    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 60000);
        return () => clearInterval(timer);
    }, []); 

    // Data fetching and processing effect
    useEffect(() => {
        const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
            if (!currentUser) {
                setUser(null);
                setTeacherData(null);
                setIsLoading(false);
                return;
            }

            setUser(currentUser);
            setIsLoading(true);

            try {
                const teacherDocRef = doc(db, "teachers", currentUser.uid);
                const teacherDocSnap = await getDoc(teacherDocRef);

                if (!teacherDocSnap.exists()) {
                    setTeacherData(null);
                    setIsLoading(false);
                    return;
                }

                const teacher = { id: teacherDocSnap.id, ...teacherDocSnap.data() } as Teacher;
                setTeacherData(teacher);

                const [classesSnap, timetableSnap, studentsSnap, salaryGradesSnap, transactionsSnap, roomsSnap, groupsSnap] = await Promise.all([
                    getDocs(collection(db, "classes")),
                    getDocs(query(collection(db, "timetables"), where("teacherId", "==", teacher.id))),
                    getDocs(collection(db, "students")),
                    getDocs(collection(db, "salaryGrades")),
                    getDocs(query(collection(db, "transactions"), where("type", "==", "manual_salary_calculation"))),
                    getDocs(collection(db, "rooms")),
                    getDocs(query(collection(db, "studentGroups"), where("teacherId", "==", teacher.id)))
                ]);

                const classesData = classesSnap.docs.map(d => ({ id: d.id, ...d.data() } as Class));
                const roomsData = roomsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Room));
                const groupsData = groupsSnap.docs.map(d => ({ id: d.id, ...d.data() } as StudentGroup));
                const studentsData = studentsSnap.docs.map(d => ({id: d.id, ...d.data()} as Student));
                const teacherTimetable = timetableSnap.docs.map(d => ({id: d.id, ...d.data()} as TimetableEntry));
                const salaryGrades = salaryGradesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));

                setAllClasses(classesData);
                setRooms(roomsData);
                setStudentGroups(groupsData);
                setStudents(studentsData);
                setMyClass(classesData.find(c => c.teacherId === teacher.id) || null);
                setTimetable(teacherTimetable);
                
                const teacherGrade = salaryGrades.find(sg => sg.id === teacher.salaryGradeId);
                const rate = teacherGrade?.rate || 0;
                setTeacherRate(rate);
                
                // Salary and Missed Lessons Calculation
                if (rate > 0 || groupsData.length > 0) {
                     const today = new Date();
                     const startDate = startOfMonth(today);
                     const endDate = today;

                     const attendanceQuery = query(
                        collection(db, "attendance"), 
                        where("date", ">=", format(startDate, 'yyyy-MM-dd')),
                        where("date", "<=", format(endDate, 'yyyy-MM-dd'))
                    );
                    const attendanceSnap = await getDocs(attendanceQuery);
                    const attendanceByDate: Record<string, AttendanceRecord> = {};
                    attendanceSnap.docs.forEach(doc => {
                        const data = doc.data() as AttendanceRecord;
                        const idParts = doc.id.split('_');
                        idParts.pop(); 
                        const docId = idParts.join('_');
                        attendanceByDate[`${docId}_${data.date}`] = data;
                    });

                    let totalSalary = 0;
                    const newMissedLessons: MissedLessonWithStatus[] = [];
                    const monthDays = eachDayOfInterval({ start: startDate, end: endDate });

                     for (const day of monthDays) {
                        const dayName = dayMap[getDay(day)];
                        const teacherLessonsForDay = teacherTimetable.filter(t => t.day === dayName);

                        for (const lesson of teacherLessonsForDay) {
                            const dateString = format(day, 'yyyy-MM-dd');
                            const attendanceRecordKey = `${lesson.classId}_${dateString}`;
                            const attendanceRecord = attendanceByDate[attendanceRecordKey];
                            const wasSaved = attendanceRecord?.saveCounts?.[lesson.period];
                            
                            const lessonTime = timeSlots[lesson.period - 1];
                            const [hour, minute] = lessonTime.split(':').map(Number);
                            const lessonStartDateTime = setMinutes(setHours(new Date(day), hour), minute);
                            const lessonEndDateTime = addMinutes(lessonStartDateTime, LESSON_DURATION_MINUTES);

                            if(wasSaved) {
                                const studentIds = Object.keys(attendanceRecord.records);
                                const presentStudentCount = studentIds.filter(studentId => (attendanceRecord.records[studentId]?.[lesson.period - 1] || '') !== 'absent').length;
                                totalSalary += presentStudentCount * rate;
                            } else if (isBefore(new Date(), lessonEndDateTime)) {
                                // Lesson is not over yet, do nothing
                            } else { 
                                const adminException = transactionsSnap.docs.some(tDoc => {
                                    const tData = tDoc.data() as Transaction;
                                    return tData.date === dateString && tData.classId === lesson.classId && tData.studentName.includes(lesson.subject) && tData.studentName.includes(teacher.id);
                                });
                                
                                const studentCountInClass = studentsData.filter(s => s.classId === lesson.classId).length;
                                const potentialSalary = studentCountInClass * rate;
                                newMissedLessons.push({ ...lesson, date: day, exceptionGranted: adminException, potentialSalary });
                                
                                const notificationId = `${dateString}-${lesson.classId}-${lesson.period}`;
                                if (!notifiedLessonsRef.current.has(notificationId) && !adminException) {
                                    const className = classesData.find(c => c.id === lesson.classId)?.name || 'N/A';
                                    createNotification({
                                        title: "O'z vaqtida olinmagan davomat",
                                        description: `O'qituvchi ${teacher.firstName} ${teacher.lastName} ${className} sinfidagi ${capitalizeWords(lesson.subject)} darsida davomatni belgilamadi.`,
                                        type: 'alert',
                                        metadata: { teacherId: teacher.id, classId: lesson.classId, date: dateString, period: lesson.period, subject: lesson.subject, }
                                    });
                                    notifiedLessonsRef.current.add(notificationId);
                                }
                            }
                        }
                    }
                    setCurrentMonthSalary(totalSalary);
                    setMissedLessons(newMissedLessons.sort((a, b) => b.date.getTime() - a.date.getTime()));
                }

            } catch (error) {
                console.error("Error fetching teacher data:", error);
            } finally {
                setIsLoading(false);
            }
        });
        
        return () => unsubscribeAuth();
    }, []); 

    const getRoomInfo = useCallback((roomId: string) => {
        const room = rooms.find(r => r.id === roomId);
        return room ? `${room.number} - ${room.name}` : null;
    }, [rooms]);
    
    const getTimetableEntry = useCallback((day: string, period: number) => {
        return timetable.find(e => e.day === day && e.period === period);
    }, [timetable]);
    
    const isCurrentLesson = useCallback((day: string, periodIndex: number) => {
        const dayName = daysOfWeek[now.getDay()];
        if (day !== dayName) return false;
    
        const [startHour, startMinute] = timeSlots[periodIndex].split(':').map(Number);
        const lessonStartTime = setMinutes(setHours(new Date(now), startHour), startMinute);
        const lessonEndTime = addMinutes(lessonStartTime, LESSON_DURATION_MINUTES); 
    
        return now >= lessonStartTime && now < lessonEndTime;
    }, [now]);
    
    const handleLessonClick = useCallback((entry: TimetableEntry, isActive: boolean) => {
        if (isActive) {
            setSelectedAttendance({ classId: entry.classId, date: new Date(), period: entry.period });
            setIsAttendanceDialogOpen(true);
        }
    }, []);
    
    const isCurrentHighSchoolLesson = useCallback((day: string, startTime: string, endTime: string) => {
        const dayName = daysOfWeek[now.getDay()];
        if (day !== dayName) return false;

        const [startHour, startMinute] = startTime.split(':').map(Number);
        const [endHour, endMinute] = endTime.split(':').map(Number);
        const lessonStartTime = setMinutes(setHours(new Date(now), startHour), startMinute);
        const lessonEndTime = setMinutes(setHours(new Date(now), endHour), endMinute);

        return now >= lessonStartTime && now < lessonEndTime;
    }, [now]);

    const handleHighSchoolLessonClick = useCallback((lesson: any, isActive: boolean) => {
        const group = studentGroups.find(g => g.id === lesson.groupId);
        if (isActive && group) {
            setSelectedAttendance({ groupId: lesson.groupId, date: new Date(), period: 1, groupType: lesson.groupType, groupLessons: group.lessons });
            setIsAttendanceDialogOpen(true);
        }
    }, [studentGroups]);
    
    const highSchoolTimetable = useMemo(() => {
        return studentGroups.flatMap(group =>
            (group.lessons || []).map(lesson => ({ ...lesson, groupName: group.name, subject: group.subject, groupId: group.id, groupType: group.type }))
        ).sort((a,b) => days.indexOf(a.day) - days.indexOf(b.day) || a.startTime.localeCompare(b.startTime));
    }, [studentGroups]);
    
    if (isLoading) {
        return (
            <div className="flex flex-col gap-8 p-4 md:p-8">
                <PageHeader title={<Skeleton className="h-8 w-48" />} />
                <div className="grid gap-6 lg:grid-cols-3">
                    <Skeleton className="h-48 lg:col-span-1" />
                    <Skeleton className="h-48 lg:col-span-2" />
                </div>
                <Skeleton className="h-96 w-full" />
            </div>
        );
    }

    if (!teacherData) {
        return (
            <div className="flex flex-col gap-8 p-4 md:p-8">
                <PageHeader title="Ruxsat yo'q" />
                <Card>
                    <CardHeader><CardTitle>Xatolik</CardTitle><CardDescription>Siz o'qituvchi sifatida ro'yxatdan o'tmagansiz.</CardDescription></CardHeader>
                </Card>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={`Xush kelibsiz, ${capitalizeWords(teacherData.firstName)}!`} />
            <BirthdayNotification />

            <div className="grid gap-6 lg:grid-cols-3">
                <Card className="lg:col-span-1">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle>Mening profilim</CardTitle>
                        <EditMyProfileDialog teacher={teacherData} onProfileUpdated={() => {
                            // Quick refresh without a full reload
                             getDoc(doc(db, "teachers", teacherData.id)).then(snap => {
                                 if (snap.exists()) setTeacherData({id: snap.id, ...snap.data()} as Teacher)
                             })
                        }}>
                            <Button variant="ghost" size="icon"><Edit className="h-4 w-4" /></Button>
                        </EditMyProfileDialog>
                    </CardHeader>
                    <CardContent className="flex flex-col items-center gap-4 text-center">
                        <Avatar className="h-24 w-24 text-3xl"><AvatarImage src={teacherData.avatarUrl} alt={teacherData.firstName} /><AvatarFallback>{teacherData.firstName[0]}{teacherData.lastName[0]}</AvatarFallback></Avatar>
                        <div>
                            <h3 className="text-xl font-bold">{capitalizeWords(teacherData.firstName)} {capitalizeWords(teacherData.lastName)}</h3>
                            <p className="text-muted-foreground">{teacherData.department}</p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-1">
                            {teacherData.subjects.map(s => <Badge key={s} variant="secondary">{capitalizeWords(s)}</Badge>)}
                        </div>
                    </CardContent>
                </Card>
                
                 <Card className="lg:col-span-1">
                    <CardHeader><CardTitle>Joriy oy uchun maosh</CardTitle><CardDescription>Hisoblangan summa davomatga bog'liq.</CardDescription></CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-4 p-4 rounded-lg border bg-secondary">
                            <div className="p-3 bg-primary/10 rounded-lg"><Banknote className="h-8 w-8 text-primary" /></div>
                            <div>
                                <p className="text-sm text-muted-foreground">Hisoblangan</p>
                                <p className="text-2xl font-bold">{currentMonthSalary.toLocaleString('uz-UZ')} so'm</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {myClass && (
                    <Card className="lg:col-span-1">
                        <CardHeader><CardTitle>Mening sinfim</CardTitle><CardDescription>Siz sinf rahbari sifatida biriktirilgan sinf ma'lumotlari.</CardDescription></CardHeader>
                        <CardContent className="space-y-4">
                           <div className="flex items-center gap-4 p-4 rounded-lg border">
                                <div className="p-3 bg-primary/10 rounded-lg"><School className="h-8 w-8 text-primary" /></div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Sinf nomi</p>
                                    <p className="text-2xl font-bold font-headline">{myClass.name}</p>
                                </div>
                           </div>
                           <div className="flex items-center gap-4 p-4 rounded-lg border">
                                <div className="p-3 bg-secondary rounded-lg"><Users className="h-8 w-8 text-secondary-foreground" /></div>
                                <div>
                                    <p className="text-sm text-muted-foreground">O'quvchilar soni</p>
                                    <p className="text-2xl font-bold">{students.filter(s => s.classId === myClass.id).length}</p>
                                </div>
                           </div>
                        </CardContent>
                         <CardFooter><Button asChild><Link href={`/classes/${myClass.id}`}>Sinfni to'liq ko'rish</Link></Button></CardFooter>
                    </Card>
                )}
            </div>
            
            <Card>
                <CardHeader><CardTitle>Haftalik dars jadvalim</CardTitle><CardDescription>Sizning bu haftadagi darslaringiz. Davomat olish uchun aktiv dars ustiga bosing.</CardDescription></CardHeader>
                <CardContent>
                    <div className="border rounded-lg overflow-auto">
                        <Table>
                            <TableHeader><TableRow><TableHead className="min-w-[100px]">Vaqt</TableHead>{days.map(day => <TableHead key={day}>{day}</TableHead>)}</TableRow></TableHeader>
                            <TableBody>
                                {timeSlots.map((slot, i) => (
                                    <TableRow key={slot}>
                                        <TableCell className="font-semibold">{slot}</TableCell>
                                        {days.map(day => {
                                            const entry = getTimetableEntry(day, i + 1);
                                            const isActive = isCurrentLesson(day, i);
                                            const roomInfo = entry?.roomId ? getRoomInfo(entry.roomId) : null;
                                            return (
                                                <TableCell 
                                                    key={`${day}-${i}`}
                                                    className={cn("cursor-pointer", entry && isActive ? "bg-primary/10 border-l-4 border-primary hover:bg-primary/20" : "opacity-70")}
                                                    onClick={() => entry && handleLessonClick(entry, isActive)}>
                                                    {entry ? (
                                                        <div className="flex items-start gap-2">
                                                            <BookOpen className="h-4 w-4 text-muted-foreground mt-0.5" />
                                                            <div className="flex flex-col">
                                                                <span className="font-medium">{capitalizeWords(entry.subject)}</span>
                                                                <span className="text-xs text-muted-foreground">{allClasses.find(c=>c.id === entry.classId)?.name}</span>
                                                                {roomInfo && (<div className="flex items-center gap-1 text-xs text-muted-foreground pt-1"><Home className="h-3 w-3"/><span>{roomInfo}</span></div>)}
                                                            </div>
                                                        </div>
                                                    ) : (<span className="text-muted-foreground text-center block">-</span>)}
                                                </TableCell>
                                            )
                                        })}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {highSchoolTimetable.length > 0 && (
                <Card>
                    <CardHeader><CardTitle>Yuqori sinflar uchun dars jadvalim</CardTitle><CardDescription>Sizning yuqori sinf guruhlari uchun darslaringiz.</CardDescription></CardHeader>
                    <CardContent>
                       <Table>
                            <TableHeader><TableRow><TableHead>Hafta kuni / Vaqti</TableHead><TableHead>Guruh / Fan</TableHead><TableHead>Xona</TableHead><TableHead>Turi</TableHead></TableRow></TableHeader>
                            <TableBody>
                                {highSchoolTimetable.map((lesson, index) => {
                                    const isActive = isCurrentHighSchoolLesson(lesson.day, lesson.startTime, lesson.endTime);
                                    return (
                                        <TableRow key={index} onClick={() => handleHighSchoolLessonClick(lesson, isActive)} className={cn("cursor-pointer hover:bg-secondary", isActive && "bg-primary/10 border-l-4 border-primary hover:bg-primary/20")}>
                                            <TableCell><div className="font-medium">{lesson.day}</div><div className="text-sm text-muted-foreground">{lesson.startTime} - {lesson.endTime}</div></TableCell>
                                            <TableCell><div className="font-medium">{lesson.groupName}</div><div className="text-sm text-muted-foreground">{lesson.subject}</div></TableCell>
                                            <TableCell>{lesson.roomId ? getRoomInfo(lesson.roomId) : '-'}</TableCell>
                                            <TableCell><Badge variant={lesson.groupType === 'major' ? 'default' : 'secondary'}>{lesson.groupType === 'major' ? 'Asosiy' : 'Majburiy'}</Badge></TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            )}

            {missedLessons.length > 0 && (
                <Collapsible className="w-full">
                     <Card>
                        <CollapsibleTrigger asChild>
                           <div className="flex w-full items-center justify-between cursor-pointer p-6 group">
                                <div className="flex flex-col items-start">
                                    <CardTitle>Maosh hisoblanmagan darslar</CardTitle>
                                    <CardDescription>Quyidagi darslar uchun o'z vaqtida davomat olinmagan.</CardDescription>
                                </div>
                                <div className="flex items-center gap-2">
                                     <Badge variant="destructive">{missedLessons.filter(l => !l.exceptionGranted).length} dars / -{totalMissedSalary.toLocaleString('uz-UZ')} so'm</Badge>
                                     <ChevronDown className="h-5 w-5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                                </div>
                           </div>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                            <CardContent>
                                <div className="space-y-4">
                                    {missedLessons.map(lesson => (
                                        <div key={`${lesson.day}-${lesson.period}-${lesson.date.toISOString()}-${lesson.subject}-${lesson.classId}`} className="flex items-center justify-between p-3 border rounded-lg">
                                            <div>
                                                <p className="font-semibold">{capitalizeWords(lesson.subject)} ({allClasses.find(c => c.id === lesson.classId)?.name})</p>
                                                <p className="text-sm text-muted-foreground">{format(lesson.date, 'dd MMMM, EEEE', { locale: uz })}, {lesson.period}-soat</p>
                                            </div>
                                            {lesson.exceptionGranted ? (
                                                <div className="flex items-center gap-2 text-xs text-green-600 bg-green-100 dark:bg-green-900/50 p-2 rounded-md"><CheckCircle className="h-4 w-4" /><span>Admin tomonidan istisno qilingan</span></div>
                                            ) : (
                                                <div className="flex items-center gap-2 text-xs text-destructive bg-destructive/10 p-2 rounded-md"><AlertTriangle className="h-4 w-4" /><span>Maosh hisoblanmadi (-{lesson.potentialSalary.toLocaleString('uz-UZ')} so'm)</span></div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </CollapsibleContent>
                    </Card>
                </Collapsible>
            )}

            <Dialog open={isAttendanceDialogOpen} onOpenChange={setIsAttendanceDialogOpen}>
                <DialogContent className="max-w-4xl">
                     {selectedAttendance && (
                         <>
                            <DialogHeader>
                                <DialogTitle>Davomat varaqasi</DialogTitle>
                                <DialogDescription>
                                    {selectedAttendance.classId 
                                        ? `${allClasses.find(c => c.id === selectedAttendance.classId)?.name} sinfi uchun davomat.` 
                                        : `${studentGroups.find(g => g.id === selectedAttendance.groupId)?.name} guruhi uchun davomat.`
                                    }
                                </DialogDescription>
                            </DialogHeader>
                            <CardContent className="p-0 pt-4">
                                <AttendanceSheet 
                                    classId={selectedAttendance.classId}
                                    groupId={selectedAttendance.groupId}
                                    date={selectedAttendance.date}
                                    activePeriod={selectedAttendance.period}
                                    teacherRate={teacherRate}
                                    onClose={() => setIsAttendanceDialogOpen(false)}
                                    groupType={selectedAttendance.groupType}
                                    groupLessons={selectedAttendance.groupLessons}
                                />
                            </CardContent>
                         </>
                     )}
                </DialogContent>
            </Dialog>

        </div>
    );
}

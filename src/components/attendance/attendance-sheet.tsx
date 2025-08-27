
"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { collection, query, where, getDocs, doc, setDoc, getDoc, addDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import type { Student, AttendanceRecord, StudentGroup, SchoolSettings, TimetableEntry, Class, Teacher } from "@/lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format, startOfDay, differenceInDays, startOfMonth, endOfMonth, getDay } from 'date-fns';
import { useTranslation } from "@/hooks/use-translation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Terminal } from "lucide-react";
import { onAuthStateChanged, User } from "firebase/auth";
import { capitalizeWords, cn } from "@/lib/utils";
import { sendMessage } from "@/ai/flows/send-message";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Lesson } from "@/components/teachers/take-attendance-button";


type AttendanceSheetProps = {
    lesson: Lesson | null;
    onClose: () => void;
};

const DEFAULT_MAJOR_SUBJECT_FEE_PER_MONTH = 250000;
const timeSlots = [
    "08:20", "09:15", "10:10", "11:05",
    "12:50", "13:45", "14:40", "15:35"
];
const NUM_PERIODS = timeSlots.length;
const MAX_SAVES_PER_LESSON = 2;

export function AttendanceSheet({ 
    lesson,
    onClose,
}: AttendanceSheetProps) {
    
    const [students, setStudents] = useState<Student[]>([]);
    const [attendance, setAttendance] = useState<HourlyAttendanceState>({});
    const [saveCounts, setSaveCounts] = useState<Record<number, number>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [userRole, setUserRole] = useState<'admin' | 'teacher' | 'parent' | null>(null);
    const [calculationLog, setCalculationLog] = useState<string>("");
    const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
    const { toast } = useToast();
    const { t } = useTranslation();

    const isOpen = !!lesson;
    const date = new Date(); // Always use current date when sheet is opened

    const { classId, groupId, groupType, groupLessons, teacherRate } = lesson || {};

    const isToday = startOfDay(date).getTime() === startOfDay(new Date()).getTime();
    const activePeriod = classId ? lesson?.period : 1;
    
    const savesForCurrentPeriod = (activePeriod && saveCounts[activePeriod]) || 0;
    const canSave = savesForCurrentPeriod < MAX_SAVES_PER_LESSON;
    
    type HourlyAttendanceState = Record<string, AttendanceStatus[]>;
    type AttendanceStatus = "present" | "absent" | "late";
    
    const attendanceDocId = useMemo(() => {
        if (!lesson) return null;
        const formattedDate = format(date, 'yyyy-MM-dd');
        if (lesson.groupId) return `${lesson.groupId}_${formattedDate}`;
        if (lesson.classId) return `${lesson.classId}_${formattedDate}`;
        return null;
    }, [lesson, date]);


    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            setCurrentUser(user);
            if (user) {
                 if (user.email === 'samandarsuhrobjonov@gmail.com') {
                    setUserRole('admin');
                 } else {
                    const teacherDoc = await getDoc(doc(db, "teachers", user.uid));
                    if (teacherDoc.exists()) {
                        setUserRole("teacher");
                    } else {
                        setUserRole("parent"); // Fallback for other logged-in users
                    }
                 }
            } else {
                setUserRole(null);
            }
        });
        return () => unsubscribe();
    }, []);

    const fetchAttendanceAndStudents = useCallback(async () => {
        if (!lesson || (!classId && !groupId)) return;
        setIsLoading(true);

        try {
            let studentsData: Student[] = [];
            
            const settingsDoc = await getDoc(doc(db, "schoolSettings", "main"));
            if (settingsDoc.exists()) {
                setSchoolSettings(settingsDoc.data() as SchoolSettings);
            }

            if (groupId) {
                const groupDoc = await getDoc(doc(db, "studentGroups", groupId));
                if (groupDoc.exists()) {
                    const groupData = groupDoc.data() as StudentGroup;
                    if (groupData.studentIds && groupData.studentIds.length > 0) {
                        const studentsQuery = query(collection(db, "students"), where("__name__", "in", groupData.studentIds));
                        const studentsSnapshot = await getDocs(studentsQuery);
                        studentsData = studentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
                    }
                }
            } else if (classId) {
                const studentsQuery = query(collection(db, "students"), where("classId", "==", classId));
                const studentsSnapshot = await getDocs(studentsQuery);
                studentsData = studentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
            }

            studentsData.sort((a,b) => a.firstName.localeCompare(b.firstName));
            setStudents(studentsData);
            
            if (attendanceDocId) {
                const attendanceDocRef = doc(db, "attendance", attendanceDocId);
                const docSnap = await getDoc(attendanceDocRef);

                if (docSnap.exists()) {
                    const data = docSnap.data() as AttendanceRecord;
                    setAttendance(data.records || {});
                    setSaveCounts(data.saveCounts || {});
                } else {
                    const initialAttendance: HourlyAttendanceState = {};
                    studentsData.forEach(student => {
                        initialAttendance[student.id] = Array(NUM_PERIODS).fill("present");
                    });
                    setAttendance(initialAttendance);
                    setSaveCounts({});
                }
            }

        } catch (error) {
            console.error("Error fetching data for attendance sheet: ", error);
            toast({
                variant: "destructive",
                title: "Error!",
                description: "Could not load students or attendance records.",
            });
        } finally {
            setIsLoading(false);
        }
    }, [classId, groupId, attendanceDocId, toast, lesson]);

    useEffect(() => {
        if(isOpen) {
            fetchAttendanceAndStudents();
        }
    }, [isOpen, fetchAttendanceAndStudents]);

    const handleStatusChange = (studentId: string, periodIndex: number, status: AttendanceStatus) => {
        setAttendance(prev => {
            const newAttendance = { ...prev };
            const studentStatuses = [...(newAttendance[studentId] || Array(NUM_PERIODS).fill("present"))];
            studentStatuses[periodIndex] = status;

            if(!activePeriod && !groupId) {
                for (let i = periodIndex + 1; i < NUM_PERIODS; i++) {
                    studentStatuses[i] = status;
                }
            }

            newAttendance[studentId] = studentStatuses;
            return newAttendance;
        });
    };

    const lessonSalary = useMemo(() => {
        if (!lesson || !activePeriod || !students.length || !teacherRate) return 0;
        
        const periodIndex = groupId ? 0 : activePeriod - 1;

        const presentStudents = students.filter(student => {
            const status = attendance[student.id]?.[periodIndex];
            return status === 'present' || status === 'late';
        });
        const presentCount = presentStudents.length;

        if (groupType === 'compulsory') {
             const salary = presentCount * teacherRate;
             setCalculationLog(`Majburiy fan: ${presentCount} o'quvchi * ${teacherRate.toLocaleString('uz-UZ')} so'm (stavka) = ${salary.toLocaleString('uz-UZ')} so'm`);
             return salary;
        }

        if (groupType === 'major' && groupLessons && groupLessons.length > 0) {
            const monthStart = startOfMonth(date);
            const monthEnd = endOfMonth(date);
            const weekDaysInUz = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            const majorSubjectFee = schoolSettings?.majorSubjectFee || DEFAULT_MAJOR_SUBJECT_FEE_PER_MONTH;

            let totalLessonsInMonth = 0;
            let currentLoopDate = new Date(monthStart);
            while(currentLoopDate <= monthEnd) {
                const dayName = weekDaysInUz[getDay(currentLoopDate)];
                const lessonsOnThisDay = groupLessons.filter(l => l.day === dayName).length;
                totalLessonsInMonth += lessonsOnThisDay;
                currentLoopDate.setDate(currentLoopDate.getDate() + 1);
            }

            if (totalLessonsInMonth === 0) {
                 setCalculationLog("Asosiy fan: Bu oyda darslar topilmadi.");
                 return 0;
            }
            
            const feePerLessonPerStudent = majorSubjectFee / totalLessonsInMonth;
            const salary = Math.round(feePerLessonPerStudent * presentCount);
            
            setCalculationLog(`Asosiy fan: ${majorSubjectFee.toLocaleString('uz-UZ')} so'm (oylik) / ${totalLessonsInMonth} dars * ${presentCount} o'quvchi = ${salary.toLocaleString('uz-UZ')} so'm`);

            return salary;
        }

        // Default for regular classes
        const salary = presentCount * teacherRate;
        setCalculationLog(`Oddiy sinf: ${presentCount} o'quvchi * ${teacherRate.toLocaleString('uz-UZ')} so'm (stavka) = ${salary.toLocaleString('uz-UZ')} so'm`);
        return salary;

    }, [attendance, activePeriod, students, teacherRate, groupType, groupLessons, date, schoolSettings, groupId, lesson]);

    const handleSaveAttendance = async () => {
        if (!currentUser || !lesson || !attendanceDocId) {
            toast({ variant: "destructive", title: "You must be logged in to save." });
            return;
        }
        
        if (!canSave && userRole === 'teacher') {
            toast({ variant: "destructive", title: "Cheklovga yetildi", description: "Siz bu dars uchun davomatni 2 martadan ortiq saqlay olmaysiz." });
            return;
        }

        setIsSubmitting(true);
        const batch = writeBatch(db);
        const attendanceDocRef = doc(db, "attendance", attendanceDocId);

        const newSaveCounts = { ...saveCounts };
        if (activePeriod) {
            newSaveCounts[activePeriod] = (newSaveCounts[activePeriod] || 0) + 1;
        }

        batch.set(attendanceDocRef, {
            classId: classId || null,
            groupId: groupId || null,
            date: format(date, 'yyyy-MM-dd'),
            records: attendance,
            saveCounts: newSaveCounts,
            lastUpdated: new Date().toISOString(),
            updatedBy: currentUser.uid,
        }, { merge: true });

        // Add transaction for salary calculation
        if (lessonSalary > 0 && currentUser.uid) {
            const transactionDocRef = doc(collection(db, "transactions"));
            const className = classId ? (await getDoc(doc(db, "classes", classId))).data()?.name : lesson.classOrGroupName;
            
            batch.set(transactionDocRef, {
                amount: lessonSalary,
                classId: classId || null,
                className: className || "Group Lesson",
                createdAt: serverTimestamp(),
                date: format(date, 'yyyy-MM-dd'),
                paymentMethod: 'system', // Indicates an internal transaction
                receivedBy: 'system',
                status: 'confirmed',
                studentId: `manual_salary_${currentUser.uid}`,
                studentName: `Salary: ${lesson.subject}`,
                type: 'manual_salary_calculation'
            });
        }


        try {
            await batch.commit();

            toast({
                title: "Success!",
                description: "Attendance has been saved successfully.",
            });

            if (activePeriod) {
                let subject = "dars";
                let teacherName = "O'qituvchi";

                if (auth.currentUser) {
                    const teacherDoc = await getDoc(doc(db, "teachers", auth.currentUser.uid));
                    if (teacherDoc.exists()) {
                        const teacher = teacherDoc.data() as Teacher;
                        teacherName = `${capitalizeWords(teacher.firstName)} ${capitalizeWords(teacher.lastName)}`;
                    }
                }

                subject = lesson.subject;
                
                const periodToNotify = groupId ? 0 : activePeriod - 1;

                for (const student of students) {
                    if (student.telegramChatId) {
                        const status = attendance[student.id]?.[periodToNotify];
                        if (status) {
                            const statusText = {
                                present: "qatnashmoqda",
                                absent: "qatnashmadi",
                                late: "kechikdi"
                            }[status];

                            const message = `Hurmatli ota-ona, sizning farzandingiz *${capitalizeWords(student.firstName)} ${capitalizeWords(student.lastName)}* bugun *${capitalizeWords(subject)}* darsida *${statusText}* deb belgilandi.\n\n_O'qituvchi: ${teacherName}_`;
                            await sendMessage({ chatId: student.telegramChatId, text: message });
                        }
                    }
                }
            }
            
            onClose();

        } catch (error) {
             console.error("Error saving attendance: ", error);
             toast({
                variant: "destructive",
                title: "Error!",
                description: "Failed to save attendance data.",
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const isEditable = (periodIndex?: number, studentStatus?: string) => {
        if (studentStatus === 'inactive') return false;
        if (userRole === 'admin') return true;
        
        if (userRole === 'teacher' && isToday && activePeriod !== undefined) {
             return (periodIndex !== undefined && periodIndex === activePeriod - 1 && canSave);
        }

        if (userRole === 'teacher' && isToday && Object.keys(saveCounts).length === 0 && activePeriod === undefined) {
            return true;
        }
        
        return false;
    }
    
    const periodsToRender = groupId ? [0] : (activePeriod ? [activePeriod - 1] : timeSlots.map((_, i) => i));

    const getColumnHeader = (periodIndex: number) => {
        if (groupId && lesson?.groupLessons && lesson.groupLessons.length > 0) {
            const todayDay = format(date, "EEEE");
            const lessonForDay = lesson.groupLessons.find(l => l.day === todayDay);
            if (lessonForDay) {
                return (
                    <div className="text-center">
                        <div>{lessonForDay.startTime} - {lessonForDay.endTime}</div>
                    </div>
                )
            }
             return <div className="text-center">Guruh darsi</div>;
        }
        return (
            <div className="text-center">
                <div>{t('period_label').replace('{period}', (periodIndex + 1).toString())}</div>
                <div className="text-xs font-normal text-muted-foreground">{timeSlots[periodIndex]}</div>
            </div>
        )
    }

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-4xl">
                <DialogHeader>
                    <DialogTitle>Davomat olish: {capitalizeWords(lesson?.subject || '')} ({capitalizeWords(lesson?.classOrGroupName || '')})</DialogTitle>
                    <DialogDescription>
                        {format(date, 'dd MMMM yyyy')} uchun davomat varaqasi.
                    </DialogDescription>
                </DialogHeader>
                <div className="p-0 pt-4">
                    {isLoading ? (
                         <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="min-w-[200px]">Student</TableHead>
                                    {periodsToRender.map((i) => (
                                         <TableHead key={i}><Skeleton className="h-5 w-20" /></TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <TableRow key={i}>
                                        <TableCell><Skeleton className="h-10 w-48" /></TableCell>
                                        {periodsToRender.map((j) => (
                                            <TableCell key={j}><Skeleton className="h-10 w-24" /></TableCell>
                                        ))}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    ) : (
                        <>
                            {activePeriod && !canSave && userRole === 'teacher' && (
                                <Alert variant="destructive" className="mb-4">
                                    <Terminal className="h-4 w-4" />
                                    <AlertTitle>Saqlash Cheklovi</AlertTitle>
                                    <AlertDescription>
                                    Siz bu dars uchun davomatni {MAX_SAVES_PER_LESSON} marta saqladingiz. Boshqa o'zgartirish kirita olmaysiz.
                                    </AlertDescription>
                                </Alert>
                            )}
                            <ScrollArea className="w-full whitespace-nowrap">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="sticky left-0 bg-card min-w-[200px] z-10">Student</TableHead>
                                            {periodsToRender.map((i) => (
                                                <TableHead key={i}>{getColumnHeader(i)}</TableHead>
                                            ))}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {students.length > 0 ? (
                                            students.map(student => {
                                                const isInactive = student.status === 'inactive';
                                                return (
                                                <TableRow key={student.id} className={cn(isInactive && 'bg-red-100/50 dark:bg-red-900/20 opacity-60')}>
                                                    <TableCell className="sticky left-0 bg-card z-10">
                                                        <div className="flex items-start gap-3">
                                                            <Avatar className="w-8 h-8 mt-1">
                                                                <AvatarImage src={student.avatarUrl} alt={student.firstName} />
                                                                <AvatarFallback>{capitalizeWords(student.firstName)?.charAt(0)}{capitalizeWords(student.lastName)?.charAt(0)}</AvatarFallback>
                                                            </Avatar>
                                                            <div>
                                                                <span className="font-medium">{capitalizeWords(student.firstName)} {capitalizeWords(student.lastName)}</span>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    {periodsToRender.map((i) => (
                                                        <TableCell key={i}>
                                                            <RadioGroup
                                                                value={attendance[student.id]?.[i] || 'present'}
                                                                onValueChange={(value) => handleStatusChange(student.id, i, value as AttendanceStatus)}
                                                                className="flex justify-center gap-2"
                                                                disabled={!isEditable(i, student.status)}
                                                            >
                                                                <RadioGroupItem value="present" id={`p-${student.id}-${i}`} className="text-green-500 border-green-500" />
                                                                <RadioGroupItem value="absent" id={`a-${student.id}-${i}`} className="text-red-500 border-red-500" />
                                                                <RadioGroupItem value="late" id={`l-${student.id}-${i}`} className="text-yellow-500 border-yellow-500"/>
                                                            </RadioGroup>
                                                        </TableCell>
                                                    ))}
                                                </TableRow>
                                                )
                                            })
                                        ) : (
                                            <TableRow>
                                                <TableCell colSpan={periodsToRender.length + 1} className="h-24 text-center text-muted-foreground">
                                                    Ushbu guruhda o'quvchilar topilmadi.
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </ScrollArea>
                            <div className="flex justify-between items-center mt-6">
                                <div className="flex items-center gap-6 pl-4">
                                    <div className="flex items-center gap-2"><div className="w-4 h-4 rounded-full bg-green-500/20 border border-green-500"></div><span className="text-sm text-muted-foreground">{t('status_present')}</span></div>
                                    <div className="flex items-center gap-2"><div className="w-4 h-4 rounded-full bg-red-500/20 border border-red-500"></div><span className="text-sm text-muted-foreground">{t('status_absent')}</span></div>
                                    <div className="flex items-center gap-2"><div className="w-4 h-4 rounded-full bg-yellow-500/20 border border-yellow-500"></div><span className="text-sm text-muted-foreground">{t('status_late')}</span></div>
                                </div>
                                <div className="flex items-center gap-4">
                                    {activePeriod && teacherRate && teacherRate > 0 && (
                                        <div className="text-right">
                                            <p className="text-sm text-muted-foreground">Ushbu dars uchun ish haqi</p>
                                            <p className="font-bold text-lg">{lessonSalary.toLocaleString('uz-UZ')} so'm</p>
                                            {calculationLog && <p className="text-xs text-muted-foreground font-mono">{calculationLog}</p>}
                                        </div>
                                    )}
                                    {isEditable(activePeriod ? activePeriod -1 : undefined) && (
                                        <Button onClick={handleSaveAttendance} disabled={isSubmitting}>{isSubmitting ? t('saving_button') : t('save_attendance_button')}</Button>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}


"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, query, where, getDocs, doc, setDoc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Student } from "@/lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format, startOfDay } from 'date-fns';
import { mockUser } from "@/lib/mock-data"; // Import mock user to check role
import { useTranslation } from "@/hooks/use-translation";

type AttendanceStatus = "present" | "absent" | "late";
type HourlyAttendanceState = Record<string, AttendanceStatus[]>;

type AttendanceSheetProps = {
    classId: string;
    date: Date;
};

const timeSlots = [
    "08:20", "09:15", "10:10", "11:05",
    "12:50", "13:45", "14:40", "15:35"
];
const NUM_PERIODS = timeSlots.length;

export function AttendanceSheet({ classId, date }: AttendanceSheetProps) {
    const [students, setStudents] = useState<Student[]>([]);
    const [attendance, setAttendance] = useState<HourlyAttendanceState>({});
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [now, setNow] = useState<Date | null>(null);
    const { toast } = useToast();
    const { t } = useTranslation();

    // Assume we get user role like this. For now, we use mock data.
    const userRole = mockUser.role;

    const fetchAttendanceData = useCallback(async (classId: string, date: Date, studentsData: Student[]) => {
        const formattedDate = format(date, 'yyyy-MM-dd');
        const attendanceDocId = `${classId}_${formattedDate}`;
        const attendanceDocRef = doc(db, "attendance", attendanceDocId);

        try {
            const docSnap = await getDoc(attendanceDocRef);
            if (docSnap.exists()) {
                const existingRecords = docSnap.data().records as HourlyAttendanceState;
                setAttendance(existingRecords);
            } else {
                // If no record exists, initialize with 'present'
                const initialAttendance: HourlyAttendanceState = {};
                studentsData.forEach(student => {
                    initialAttendance[student.id] = Array(NUM_PERIODS).fill("present");
                });
                setAttendance(initialAttendance);
            }
        } catch (error) {
            console.error("Error fetching attendance data: ", error);
            toast({
                variant: "destructive",
                title: "Error!",
                description: "Could not load saved attendance records.",
            });
        }
    }, [toast]);


    useEffect(() => {
        setNow(new Date());

        const fetchStudentsAndAttendance = async () => {
            setIsLoading(true);
            try {
                const studentsQuery = query(
                    collection(db, "students"),
                    where("classId", "==", classId)
                );
                const studentsSnapshot = await getDocs(studentsQuery);
                const studentsData = studentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)).sort((a,b) => a.firstName.localeCompare(b.firstName));
                
                setStudents(studentsData);
                await fetchAttendanceData(classId, date, studentsData);

            } catch (error) {
                console.error("Error fetching students for attendance: ", error);
                 toast({
                    variant: "destructive",
                    title: "Error!",
                    description: "Could not load students for this class.",
                });
            } finally {
                setIsLoading(false);
            }
        };

        if (classId && date) {
            fetchStudentsAndAttendance();
        }
    }, [classId, date, toast, fetchAttendanceData]);

    const handleStatusChange = (studentId: string, periodIndex: number, status: AttendanceStatus) => {
        setAttendance(prev => {
            const newAttendance = { ...prev };
            const studentStatuses = [...(newAttendance[studentId] || Array(NUM_PERIODS).fill("present"))];
            studentStatuses[periodIndex] = status;

            // When a status is set, propagate it to subsequent periods for that day
            for (let i = periodIndex + 1; i < NUM_PERIODS; i++) {
                studentStatuses[i] = status;
            }

            newAttendance[studentId] = studentStatuses;
            return newAttendance;
        });
    };

    const handleSaveAttendance = async () => {
        setIsSubmitting(true);
        const formattedDate = format(date, 'yyyy-MM-dd');
        const attendanceDocId = `${classId}_${formattedDate}`;
        const attendanceDocRef = doc(db, "attendance", attendanceDocId);

        try {
            await setDoc(attendanceDocRef, {
                classId,
                date: formattedDate,
                records: attendance,
                lastUpdated: new Date().toISOString(),
                updatedBy: mockUser.id, // Save who updated it
            }, { merge: true });
            toast({
                title: "Success!",
                description: "Attendance has been saved successfully.",
            });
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

    const isSlotEditable = (periodIndex: number) => {
        // Admin can edit anything anytime
        if (userRole === 'admin') {
            return true;
        }

        if (!now) return false; 
        
        const today = startOfDay(now);
        const selectedDay = startOfDay(date);
        
        // Disable editing for future dates
        if (selectedDay.getTime() > today.getTime()) {
            return false;
        }

        // If selected day is in the past, it's not editable for non-admins.
        if (selectedDay.getTime() < today.getTime()) {
            return false;
        }

        // If it's today, check the time slot
        const [hours, minutes] = timeSlots[periodIndex].split(':').map(Number);
        const slotTime = new Date();
        slotTime.setHours(hours, minutes, 0, 0);
        
        // Allow editing only for slots that haven't started yet
        return now.getTime() < slotTime.getTime();
    };


    if (isLoading) {
        return (
             <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="min-w-[200px]">Student</TableHead>
                        {Array.from({ length: NUM_PERIODS }).map((_, i) => (
                             <TableHead key={i}><Skeleton className="h-5 w-20" /></TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                            <TableCell><Skeleton className="h-10 w-48" /></TableCell>
                            {Array.from({ length: NUM_PERIODS }).map((_, j) => (
                                <TableCell key={j}><Skeleton className="h-10 w-24" /></TableCell>
                            ))}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        )
    }

    const sheetTitle = t('attendance_sheet_title').replace('{date}', date.toLocaleDateString());

    return (
        <div className="border rounded-lg p-4">
            <h3 className="font-bold mb-4">{sheetTitle}</h3>
            <ScrollArea className="w-full whitespace-nowrap">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="sticky left-0 bg-card min-w-[200px] z-10">Student</TableHead>
                            {timeSlots.map((slot, i) => (
                                <TableHead key={i} className="text-center">
                                    <div>{t('period_label').replace('{period}', (i + 1).toString())}</div>
                                    <div className="text-xs font-normal text-muted-foreground">{slot}</div>
                                </TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {students.map(student => (
                            <TableRow key={student.id}>
                                <TableCell className="sticky left-0 bg-card z-10">
                                    <div className="flex items-center gap-3">
                                        <Avatar className="w-8 h-8">
                                            <AvatarImage src={student.avatarUrl} alt={student.firstName} />
                                            <AvatarFallback>
                                                {student.firstName?.charAt(0)}{student.lastName?.charAt(0)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <span className="font-medium">{student.firstName} {student.lastName}</span>
                                    </div>
                                </TableCell>
                                {Array.from({ length: NUM_PERIODS }).map((_, i) => (
                                    <TableCell key={i}>
                                         <RadioGroup
                                            value={attendance[student.id]?.[i] || 'present'}
                                            onValueChange={(value) => handleStatusChange(student.id, i, value as AttendanceStatus)}
                                            className="flex justify-center gap-2"
                                            disabled={!isSlotEditable(i)}
                                        >
                                            <RadioGroupItem value="present" id={`p-${student.id}-${i}`} className="text-green-500 border-green-500" />
                                            <RadioGroupItem value="absent" id={`a-${student.id}-${i}`} className="text-red-500 border-red-500" />
                                            <RadioGroupItem value="late" id={`l-${student.id}-${i}`} className="text-yellow-500 border-yellow-500"/>
                                        </RadioGroup>
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </ScrollArea>
             <div className="flex justify-end items-center mt-6">
                 <div className="flex items-center gap-6 mr-auto pl-4">
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full bg-green-500/20 border border-green-500 ring-1 ring-green-500/30"></div>
                        <span className="text-sm text-muted-foreground">{t('status_present')}</span>
                    </div>
                     <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full bg-red-500/20 border border-red-500 ring-1 ring-red-500/30"></div>
                        <span className="text-sm text-muted-foreground">{t('status_absent')}</span>
                    </div>
                     <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full bg-yellow-500/20 border border-yellow-500 ring-1 ring-yellow-500/30"></div>
                        <span className="text-sm text-muted-foreground">{t('status_late')}</span>
                    </div>
                </div>
                <Button onClick={handleSaveAttendance} disabled={isSubmitting}>
                    {isSubmitting ? t('saving_button') : t('save_attendance_button')}
                </Button>
            </div>
        </div>
    );
}

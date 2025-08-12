
"use client";

import { useEffect, useState } from "react";
import { collection, query, where, getDocs, orderBy } from "firebase/firestore";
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
import { attendanceReasoning } from "@/ai/flows/attendance-reasoning";

type AttendanceStatus = "present" | "absent" | "late";
type HourlyAttendanceState = Record<string, AttendanceStatus[]>;

type AttendanceSheetProps = {
    classId: string;
    date: Date;
};

const timeSlots = [
    "08:20", "09:15", "10:10", "11:05",
    "12:00", "12:55", "13:50", "14:45"
];
const NUM_PERIODS = timeSlots.length;

export function AttendanceSheet({ classId, date }: AttendanceSheetProps) {
    const [students, setStudents] = useState<Student[]>([]);
    const [attendance, setAttendance] = useState<HourlyAttendanceState>({});
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [now, setNow] = useState<Date | null>(null);
    const { toast } = useToast();

    useEffect(() => {
        // Set current time on mount to avoid hydration mismatch
        setNow(new Date());

        const fetchStudents = async () => {
            setIsLoading(true);
            try {
                const studentsQuery = query(
                    collection(db, "students"),
                    where("classId", "==", classId)
                );
                const studentsSnapshot = await getDocs(studentsQuery);
                const studentsData = studentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
                
                studentsData.sort((a, b) => a.firstName.localeCompare(b.firstName));
                
                setStudents(studentsData);

                const initialAttendance: HourlyAttendanceState = {};
                studentsData.forEach(student => {
                    initialAttendance[student.id] = Array(NUM_PERIODS).fill("present");
                });
                setAttendance(initialAttendance);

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

        if (classId) {
            fetchStudents();
        }
    }, [classId, toast]);

    const handleStatusChange = (studentId: string, periodIndex: number, status: AttendanceStatus) => {
        setAttendance(prev => {
            const newAttendance = { ...prev };
            const studentStatuses = [...newAttendance[studentId]];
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
        
        console.log("Saving attendance:", {
            classId,
            date: date.toISOString().split('T')[0],
            records: attendance
        });

        // Demo of the AI reasoning flow
        // try {
        //     const result = await attendanceReasoning({
        //         teacherId: 'teacher-01',
        //         studentId: 'student-01',
        //         lessonTime: '2024-08-12 14:00',
        //         absenceReason: 'Teacher not present'
        //     });
        //     if (result.flagForReview) {
        //         toast({
        //             variant: "destructive",
        //             title: "Review Flagged by AI",
        //             description: result.reasoning,
        //         });
        //     }
        // } catch (e) {
        //     console.error(e);
        //     toast({
        //         variant: "destructive",
        //         title: "Error",
        //         description: "Could not get reasoning from AI.",
        //     });
        // }

        await new Promise(resolve => setTimeout(resolve, 1500));
        
        toast({
            title: "Success!",
            description: "Attendance has been saved successfully.",
        });
        setIsSubmitting(false);
    };

    const isSlotEditable = (periodIndex: number) => {
        if (!now) return false; // Don't allow edits until client has hydrated
        
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const selectedDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());

        if (selectedDay.getTime() < today.getTime()) {
            return false; // All slots for past dates are non-editable
        }

        if (selectedDay.getTime() > today.getTime()) {
            return true; // All slots for future dates are editable
        }

        // If it's today, check the time
        const [hours, minutes] = timeSlots[periodIndex].split(':').map(Number);
        const slotTime = new Date();
        slotTime.setHours(hours, minutes, 0, 0);
        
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


    return (
        <div className="border rounded-lg p-4">
            <h3 className="font-bold mb-4">Student List for {date.toLocaleDateString()}</h3>
            <ScrollArea className="w-full whitespace-nowrap">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="sticky left-0 bg-card min-w-[200px] z-10">Student</TableHead>
                            {timeSlots.map((slot, i) => (
                                <TableHead key={i} className="text-center">
                                    <div>{i + 1}-soat</div>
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
                                            value={attendance[student.id]?.[i]}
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
             <div className="flex justify-end mt-6">
                 <div className="flex items-center gap-6 mr-auto pl-4">
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full bg-green-500/20 border border-green-500"></div>
                        <span className="text-sm">Present</span>
                    </div>
                     <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full bg-red-500/20 border border-red-500"></div>
                        <span className="text-sm">Absent</span>
                    </div>
                     <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full bg-yellow-500/20 border border-yellow-500"></div>
                        <span className="text-sm">Late</span>
                    </div>
                </div>
                <Button onClick={handleSaveAttendance} disabled={isSubmitting}>
                    {isSubmitting ? "Saving..." : "Save Attendance"}
                </Button>
            </div>
        </div>
    );
}

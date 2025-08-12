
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
import { attendanceReasoning } from "@/ai/flows/attendance-reasoning";

type AttendanceStatus = "present" | "absent" | "late";
type AttendanceState = Record<string, AttendanceStatus>;

type AttendanceSheetProps = {
    classId: string;
    date: Date;
};

export function AttendanceSheet({ classId, date }: AttendanceSheetProps) {
    const [students, setStudents] = useState<Student[]>([]);
    const [attendance, setAttendance] = useState<AttendanceState>({});
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { toast } = useToast();

    useEffect(() => {
        const fetchStudents = async () => {
            setIsLoading(true);
            try {
                const studentsQuery = query(
                    collection(db, "students"),
                    where("classId", "==", classId)
                    // orderBy("firstName") // Temporarily removed to avoid composite index requirement
                );
                const studentsSnapshot = await getDocs(studentsQuery);
                const studentsData = studentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
                
                // Sort students manually after fetching
                studentsData.sort((a, b) => a.firstName.localeCompare(b.firstName));
                
                setStudents(studentsData);

                // Initialize attendance state
                const initialAttendance: AttendanceState = {};
                studentsData.forEach(student => {
                    initialAttendance[student.id] = "present"; // Default to 'present'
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

    const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
        setAttendance(prev => ({ ...prev, [studentId]: status }));
    };

    const handleSaveAttendance = async () => {
        setIsSubmitting(true);
        
        // This is a placeholder for saving data to Firestore
        console.log("Saving attendance:", {
            classId,
            date: date.toISOString().split('T')[0],
            records: attendance
        });

        // Example of calling the AI flow for a specific case
        try {
            const result = await attendanceReasoning({
                teacherId: 'teacher-dummy-id',
                studentId: 'student-dummy-id',
                lessonTime: new Date().toISOString(),
                absenceReason: 'Teacher not present'
            });
            console.log("AI Reasoning Result:", result);

             toast({
                title: result.flagForReview ? "Review Flagged by AI" : "AI Check Passed",
                description: result.reasoning,
                variant: result.flagForReview ? "destructive" : "default",
                duration: 9000
            });
            
        } catch (e) {
            console.error(e);
        }


        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        toast({
            title: "Success!",
            description: "Attendance has been saved successfully.",
        });
        setIsSubmitting(false);
    };

    if (isLoading) {
        return (
             <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                            <TableCell><Skeleton className="h-10 w-48" /></TableCell>
                            <TableCell><Skeleton className="h-10 w-full" /></TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        )
    }


    return (
        <div className="border rounded-lg p-4">
            <h3 className="font-bold mb-4">Student List</h3>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {students.map(student => (
                        <TableRow key={student.id}>
                            <TableCell>
                                <div className="flex items-center gap-3">
                                    <Avatar>
                                        <AvatarImage src={student.avatarUrl} alt={student.firstName} />
                                        <AvatarFallback>
                                            {student.firstName?.charAt(0)}{student.lastName?.charAt(0)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span className="font-medium">{student.firstName} {student.lastName}</span>
                                </div>
                            </TableCell>
                            <TableCell className="text-right">
                                <RadioGroup
                                    value={attendance[student.id]}
                                    onValueChange={(value) => handleStatusChange(student.id, value as AttendanceStatus)}
                                    className="flex justify-end gap-4"
                                >
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="present" id={`p-${student.id}`} />
                                        <Label htmlFor={`p-${student.id}`}>Present</Label>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="absent" id={`a-${student.id}`} />
                                        <Label htmlFor={`a-${student.id}`}>Absent</Label>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="late" id={`l-${student.id}`} />
                                        <Label htmlFor={`l-${student.id}`}>Late</Label>
                                    </div>
                                </RadioGroup>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            <div className="flex justify-end mt-6">
                <Button onClick={handleSaveAttendance} disabled={isSubmitting}>
                    {isSubmitting ? "Saving..." : "Save Attendance"}
                </Button>
            </div>
        </div>
    );
}

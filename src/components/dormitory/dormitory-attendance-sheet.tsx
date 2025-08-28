
"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import type { Student, AttendanceRecord } from "@/lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format, setHours, setMinutes, isWithinInterval, isToday, startOfDay } from 'date-fns';
import { capitalizeWords, cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Sunset, Moon, Sun } from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";

type DormitoryAttendanceSheetProps = {
    students: Student[];
    isLoading: boolean;
    onAttendanceTaken: () => void;
    date: Date;
};

type AttendanceStatus = "present" | "absent";
type AttendanceState = Record<string, AttendanceStatus[]>;

const timeSlots = [
  { name: 'Kunduzgi', start: 17, end: 18, icon: Sunset },
  { name: 'Kechki', start: 20, end: 21, icon: Moon },
  { name: 'Ertalab', start: 7, end: 8, icon: Sun },
];

export function DormitoryAttendanceSheet({ students, isLoading, onAttendanceTaken, date }: DormitoryAttendanceSheetProps) {
    const [attendance, setAttendance] = useState<AttendanceState>({});
    const [isSubmitting, setIsSubmitting] = useState<Record<number, boolean>>({});
    const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);
    const { toast } = useToast();

    const attendanceDocId = useMemo(() => `dormitory_${format(date, 'yyyy-MM-dd')}`, [date]);
    
    useEffect(() => {
        const checkActiveSlot = () => {
            if (isToday(date)) {
                const now = new Date();
                const currentActiveSlot = timeSlots.findIndex(slot => {
                    const start = setHours(setMinutes(now, 0), slot.start);
                    const end = setHours(setMinutes(now, 0), slot.end);
                    return isWithinInterval(now, { start, end });
                });
                setActiveSlotIndex(currentActiveSlot === -1 ? null : currentActiveSlot);
            } else {
                 setActiveSlotIndex(null);
            }
        };

        checkActiveSlot();
        const timer = setInterval(checkActiveSlot, 60000); // Check every minute
        return () => clearInterval(timer);
    }, [date]);

    const fetchAttendanceData = useCallback(async () => {
        const docRef = doc(db, "attendance", attendanceDocId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const data = docSnap.data() as AttendanceRecord;
            setAttendance(data.records as any || {});
        } else {
            const initialAttendance: AttendanceState = {};
            students.forEach(student => {
                initialAttendance[student.id] = Array(timeSlots.length).fill("present");
            });
            setAttendance(initialAttendance);
        }
    }, [attendanceDocId, students]);

    useEffect(() => {
        if (!isLoading && students.length > 0) {
            fetchAttendanceData();
        }
    }, [isLoading, students, fetchAttendanceData, date]); // Refetch when date changes

    const handleStatusChange = (studentId: string, slotIndex: number, status: AttendanceStatus) => {
        setAttendance(prev => {
            const newAttendance = { ...prev };
            const studentStatuses = [...(newAttendance[studentId] || Array(timeSlots.length).fill("present"))];
            studentStatuses[slotIndex] = status;
            newAttendance[studentId] = studentStatuses;
            return newAttendance;
        });
    };

    const handleSaveAttendance = async (slotIndex: number) => {
        const currentUser = auth.currentUser;
        if (!currentUser) {
            toast({variant: "destructive", title: "Xatolik!", description: "Davomatni saqlash uchun tizimga kirishingiz kerak."});
            return;
        }

        setIsSubmitting(prev => ({ ...prev, [slotIndex]: true }));
        try {
            const docRef = doc(db, "attendance", attendanceDocId);
            await setDoc(docRef, {
                classId: 'dormitory_main', // Special ID for dormitory
                groupId: null,
                date: format(date, 'yyyy-MM-dd'),
                records: attendance,
                lastUpdated: new Date().toISOString(),
                updatedBy: currentUser.uid,
            }, { merge: true });

            toast({
                title: "Muvaffaqiyatli!",
                description: "Davomat muvaffaqiyatli saqlandi.",
            });
            onAttendanceTaken();
        } catch (error) {
            console.error("Error saving dormitory attendance: ", error);
            toast({
                variant: "destructive",
                title: "Xatolik!",
                description: "Davomatni saqlashda xatolik yuz berdi.",
            });
        } finally {
            setIsSubmitting(prev => ({ ...prev, [slotIndex]: false }));
        }
    };
    
    return (
        <Card>
            <CardHeader>
                <CardTitle>Davomat varaqasi: {format(date, 'dd MMMM yyyy')}</CardTitle>
                <CardDescription>
                    Yotoqxonada yashovchi o'quvchilar uchun kunlik davomat varaqasi. Davomat faqat belgilangan vaqt oralig'ida olinadi.
                </CardDescription>
            </CardHeader>
            <CardContent>
                {isLoading ? (
                     <Skeleton className="h-64 w-full"/>
                ) : students.length === 0 ? (
                    <Alert>
                        <Moon className="h-4 w-4" />
                        <AlertTitle>O'quvchilar topilmadi</AlertTitle>
                        <AlertDescription>
                            Hozircha yotoqxonada yashovchi o'quvchilar tizimga kiritilmagan.
                        </AlertDescription>
                    </Alert>
                ) : (
                    <ScrollArea className="h-[60vh]">
                        <Table>
                            <TableHeader className="sticky top-0 bg-background z-10">
                                <TableRow>
                                    <TableHead className="w-[300px]">O'quvchi</TableHead>
                                    {timeSlots.map((slot, index) => (
                                        <TableHead key={index} className={cn("text-center", activeSlotIndex === index && isToday(date) && "text-primary font-bold")}>
                                            <div className="flex flex-col items-center justify-center">
                                                <slot.icon className="h-5 w-5 mb-1"/>
                                                <span>{slot.name}</span>
                                                <span className="text-xs font-normal">({slot.start}:00 - {slot.end}:00)</span>
                                            </div>
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {students.map(student => (
                                    <TableRow key={student.id}>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <Avatar className="w-9 h-9">
                                                    <AvatarImage src={student.avatarUrl} alt={student.firstName} />
                                                    <AvatarFallback>{capitalizeWords(student.firstName)?.charAt(0)}{capitalizeWords(student.lastName)?.charAt(0)}</AvatarFallback>
                                                </Avatar>
                                                <span className="font-medium">{capitalizeWords(student.firstName)} {capitalizeWords(student.lastName)}</span>
                                            </div>
                                        </TableCell>
                                        {timeSlots.map((slot, index) => (
                                            <TableCell key={index} className="text-center">
                                                <RadioGroup
                                                    value={attendance[student.id]?.[index] || 'present'}
                                                    onValueChange={(value) => handleStatusChange(student.id, index, value as AttendanceStatus)}
                                                    className="flex justify-center gap-4"
                                                    disabled={activeSlotIndex !== index || !isToday(date)}
                                                >
                                                    <RadioGroupItem value="present" id={`p-${student.id}-${index}`} className="text-green-500 border-green-500 h-5 w-5" />
                                                    <RadioGroupItem value="absent" id={`a-${student.id}-${index}`} className="text-red-500 border-red-500 h-5 w-5" />
                                                </RadioGroup>
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </ScrollArea>
                )}
                 <div className="flex items-center justify-end gap-4 mt-6">
                    {timeSlots.map((slot, index) => (
                         <Button 
                            key={index} 
                            onClick={() => handleSaveAttendance(index)} 
                            disabled={activeSlotIndex !== index || isSubmitting[index] || !isToday(date)}
                         >
                            {isSubmitting[index] ? "Saqlanmoqda..." : `${slot.name} Davomatni Saqlash`}
                         </Button>
                    ))}
                 </div>
            </CardContent>
        </Card>
    );
}

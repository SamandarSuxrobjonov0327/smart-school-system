
"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, query, where, onSnapshot, doc, updateDoc, writeBatch, getDoc, getDocs } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import { HandCoins } from "lucide-react";

import { db, auth } from "@/lib/firebase";
import type { Notification, Teacher, Class, Student, SalaryGrade, Transaction } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { capitalizeWords } from "@/lib/utils";
import { confirmSalaryCalculation } from "@/lib/actions";

export default function UnaccountedLessonsPage() {
    const [lessons, setLessons] = useState<Notification[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [classes, setClasses] = useState<Class[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isProcessing, setIsProcessing] = useState<Record<string, boolean>>({});
    const router = useRouter();
    const { toast } = useToast();

    useEffect(() => {
        const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
            if (user && user.email === 'samandarsuhrobjonov@gmail.com') {
                const q = query(
                    collection(db, "notifications"),
                    where("type", "==", "alert"),
                    where("read", "==", false)
                );
                const unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
                    const fetchedLessons = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification))
                        .sort((a, b) => (b.createdAt as any).toDate() - (a.createdAt as any).toDate());
                    setLessons(fetchedLessons);
                    setIsLoading(false);
                }, (error) => {
                    console.error("Error fetching unaccounted lessons:", error);
                    setIsLoading(false);
                });

                return () => unsubscribeSnapshot();
            } else if (user) {
                router.push('/teacher/dashboard');
            } else {
                router.push('/login');
            }
        });

        const fetchRelatedData = async () => {
             const [teachersSnap, classesSnap] = await Promise.all([
                getDocs(collection(db, "teachers")),
                getDocs(collection(db, "classes")),
            ]);
            setTeachers(teachersSnap.docs.map(doc => ({id: doc.id, ...doc.data()} as Teacher)));
            setClasses(classesSnap.docs.map(doc => ({id: doc.id, ...doc.data()} as Class)));
        }
        
        fetchRelatedData();

        return () => unsubscribeAuth();
    }, [router]);
    
    const getTeacherName = (teacherId: string | undefined) => {
        if(!teacherId) return "Noma'lum";
        const teacher = teachers.find(t => t.id === teacherId);
        return teacher ? capitalizeWords(`${teacher.firstName} ${teacher.lastName}`) : "Noma'lum o'qituvchi";
    }

    const getClassName = (classId: string | undefined | null) => {
        if(!classId) return "Guruh darsi";
        const cls = classes.find(c => c.id === classId);
        return cls ? capitalizeWords(cls.name) : "Noma'lum sinf";
    }
    
    const handleConfirm = async (notification: Notification) => {
        setIsProcessing(prev => ({...prev, [notification.id]: true}));
        try {
            await confirmSalaryCalculation({notificationId: notification.id});
            toast({
                title: "Muvaffaqiyatli!",
                description: `${getTeacherName(notification.metadata?.teacherId)} uchun maosh hisoblandi.`
            });
        } catch (error) {
            console.error("Error confirming salary calculation:", error);
            toast({
                variant: "destructive",
                title: "Xatolik!",
                description: "Maoshni hisoblashda xatolik yuz berdi."
            });
        } finally {
            setIsProcessing(prev => ({...prev, [notification.id]: false}));
        }
    }


    return (
        <div className="flex flex-col gap-8">
            <PageHeader title="Hisoblanmagan darslar" />

            <Card>
                <CardHeader>
                    <CardTitle>Tasdiqlanmagan darslar</CardTitle>
                    <CardDescription>
                        Quyida o'z vaqtida davomat qilinmagan va maoshi hisoblanmagan darslar ro'yxati keltirilgan.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>O'qituvchi</TableHead>
                                <TableHead>Fan</TableHead>
                                <TableHead>Sinf / Guruh</TableHead>
                                <TableHead>Sana</TableHead>
                                <TableHead>Dars</TableHead>
                                <TableHead className="text-right">Maosh (so'm)</TableHead>
                                <TableHead className="text-right">Harakat</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                Array.from({length: 5}).map((_, i) => (
                                    <TableRow key={i}>
                                        <TableCell><Skeleton className="h-6 w-32"/></TableCell>
                                        <TableCell><Skeleton className="h-6 w-24"/></TableCell>
                                        <TableCell><Skeleton className="h-6 w-20"/></TableCell>
                                        <TableCell><Skeleton className="h-6 w-24"/></TableCell>
                                        <TableCell><Skeleton className="h-6 w-16"/></TableCell>
                                        <TableCell><Skeleton className="h-6 w-24"/></TableCell>
                                        <TableCell><Skeleton className="h-10 w-28 ml-auto"/></TableCell>
                                    </TableRow>
                                ))
                            ) : lessons.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                                        Hisoblanmagan darslar mavjud emas.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                lessons.map(lesson => (
                                    <TableRow key={lesson.id}>
                                        <TableCell className="font-medium">{getTeacherName(lesson.metadata?.teacherId)}</TableCell>
                                        <TableCell>{capitalizeWords(lesson.metadata?.subject || "")}</TableCell>
                                        <TableCell><Badge variant="secondary">{getClassName(lesson.metadata?.classId)}</Badge></TableCell>
                                        <TableCell>{lesson.metadata?.date}</TableCell>
                                        <TableCell>{lesson.metadata?.period}-soat</TableCell>
                                        <TableCell className="text-right font-semibold text-destructive">- {(lesson.metadata?.missedSalary || 0).toLocaleString('uz-UZ')}</TableCell>
                                        <TableCell className="text-right">
                                            <Button size="sm" onClick={() => handleConfirm(lesson)} disabled={isProcessing[lesson.id]}>
                                                <HandCoins className="mr-2 h-4 w-4"/>
                                                {isProcessing[lesson.id] ? "Hisoblanmoqda..." : "Maosh hisoblash"}
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    )
}

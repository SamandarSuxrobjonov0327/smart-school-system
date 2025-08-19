
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import Link from "next/link";
import { Users, MoreHorizontal, GraduationCap } from "lucide-react";
import { onAuthStateChanged, User } from "firebase/auth";
import { useRouter } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { db, auth } from "@/lib/firebase";
import type { Class, Teacher, Student } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { AddClassDialog } from "@/components/classes/add-class-dialog";
import { capitalizeWords, cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EditClassDialog } from "@/components/classes/edit-class-dialog";
import { DeleteClassDialog } from "@/components/classes/delete-class-dialog";
import { Progress } from "@/components/ui/progress";


export default function ClassesPage() {
    const [classes, setClasses] = useState<Class[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const { t } = useTranslation();
    const router = useRouter();

    const fetchData = async () => {
        // We don't set loading to true here to avoid flickering when refetching
        try {
            const [classesSnapshot, teachersSnapshot, studentsSnapshot] = await Promise.all([
                getDocs(collection(db, "classes")),
                getDocs(collection(db, "teachers")),
                getDocs(collection(db, "students"))
            ]);
            
            const classesData = classesSnapshot.docs.map(doc => {
                const data = doc.data();
                return { id: doc.id, ...data, name: capitalizeWords(data.name) } as Class;
            });
            const teachersData = teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
            const studentsData = studentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));

            setClasses(classesData);
            setTeachers(teachersData);
            setStudents(studentsData);

        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setIsLoading(false);
        }
    };


    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user: User | null) => {
            if (user) {
                if (user.email !== 'samandarsuhrobjonov@gmail.com') {
                    router.push('/teacher/dashboard');
                    return;
                }
                fetchData();
            } else {
                router.push('/login');
                setIsLoading(false);
            }
        });
        return () => unsubscribe();
    }, [router]);

    const getTeacherName = (teacherId: string) => {
        const teacher = teachers.find(t => t.id === teacherId);
        return teacher ? capitalizeWords(`${teacher.firstName} ${teacher.lastName}`) : 'N/A';
    }

    const getStudentCount = (classId: string) => {
        return students.filter(s => s.classId === classId).length;
    }
    
    const getProgressColor = (level: number) => {
        if (level < 33) return "bg-destructive";
        if (level < 66) return "bg-yellow-500";
        return "bg-green-500";
    }

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={t('classes_title')}>
                <AddClassDialog teachers={teachers} onClassAdded={fetchData} />
            </PageHeader>
            
            {isLoading ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <Card key={i}>
                            <CardHeader>
                                <Skeleton className="h-6 w-2/4" />
                                <Skeleton className="h-4 w-3/4" />
                            </CardHeader>
                            <CardContent>
                                <Skeleton className="h-4 w-1/3" />
                                <Skeleton className="h-4 w-full mt-4" />
                                <Skeleton className="h-2 w-full mt-2" />
                            </CardContent>
                            <CardFooter>
                                <Skeleton className="h-10 w-full" />
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            ) : classes.length === 0 ? (
                 <Card>
                    <CardHeader>
                        <CardTitle>{t('no_classes_found_title')}</CardTitle>
                        <CardDescription>{t('no_classes_found_description')}</CardDescription>
                    </CardHeader>
                </Card>
            ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {classes.map((c) => (
                            <Card key={c.id} className="flex flex-col">
                                <CardHeader className="flex flex-row justify-between items-start">
                                    <div>
                                        <CardTitle className="font-headline">{c.name}</CardTitle>
                                        <CardDescription>{t('class_teacher')}: {getTeacherName(c.teacherId)}</CardDescription>
                                    </div>
                                     <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button size="icon" variant="ghost">
                                            <MoreHorizontal className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent>
                                             <EditClassDialog classData={c} teachers={teachers} onClassUpdated={fetchData}>
                                                <DropdownMenuItem onSelect={(e) => e.preventDefault()}>{t('dropdown_edit')}</DropdownMenuItem>
                                             </EditClassDialog>
                                            <DropdownMenuSeparator />
                                            <DeleteClassDialog classId={c.id} className={c.name} onClassDeleted={fetchData}>
                                                <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">{t('dropdown_delete')}</DropdownMenuItem>
                                            </DeleteClassDialog>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </CardHeader>
                                <CardContent className="flex-grow space-y-4">
                                    <div className="flex items-center text-muted-foreground">
                                        <Users className="w-4 h-4 mr-2" />
                                        <span>{getStudentCount(c.id)} {t('students_count')}</span>
                                    </div>
                                    <div className="space-y-2">
                                        <div className="flex justify-between items-baseline text-sm text-muted-foreground">
                                            <span className="flex items-center gap-2">
                                                <GraduationCap className="w-4 h-4" />
                                                O'zlashtirish darajasi
                                            </span>
                                            <span className="font-semibold text-foreground">{c.masteryLevel || 0}%</span>
                                        </div>
                                        <Progress 
                                            value={c.masteryLevel || 0} 
                                            indicatorClassName={getProgressColor(c.masteryLevel || 0)} 
                                        />
                                    </div>
                                </CardContent>
                                <CardFooter>
                                    <Button asChild className="w-full">
                                        <Link href={`/classes/${c.id}`}>{t('view_class_button')}</Link>
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))
                    }
                </div>
            )}
        </div>
    );
}

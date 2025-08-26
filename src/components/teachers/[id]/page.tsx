
"use client";

import { useEffect, useState, useCallback } from "react";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { notFound, useParams, useRouter } from "next/navigation";
import { ArrowLeft, Cake, Phone, User as UserIcon, Calendar as CalendarIcon, DollarSign, Edit, BookOpen } from "lucide-react";
import Link from "next/link";
import { onAuthStateChanged, User } from "firebase/auth";
import { format } from "date-fns";

import { db, auth } from "@/lib/firebase";
import type { Teacher, SalaryGrade } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { EditTeacherDialog } from "@/components/teachers/edit-teacher-dialog";
import { capitalizeWords } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";


const DetailItem = ({ icon, label, value }: { icon: React.ElementType, label: string, value: React.ReactNode }) => {
    const Icon = icon;
    return (
        <div className="flex items-start gap-4">
            <Icon className="w-5 h-5 text-muted-foreground mt-1" />
            <div>
                <p className="text-sm text-muted-foreground">{label}</p>
                <div className="font-medium">{value}</div>
            </div>
        </div>
    )
}

export default function TeacherProfilePage() {
    const { id } = useParams();
    const [teacher, setTeacher] = useState<Teacher | null>(null);
    const [salaryGrades, setSalaryGrades] = useState<SalaryGrade[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const { t } = useTranslation();
    const router = useRouter();

    const fetchData = useCallback(async () => {
        if (typeof id !== 'string') return;
        
        try {
            const [teacherDocSnap, gradesSnapshot] = await Promise.all([
                getDoc(doc(db, "teachers", id)),
                getDocs(collection(db, "salaryGrades"))
            ]);

            if (teacherDocSnap.exists()) {
                setTeacher({ id: teacherDocSnap.id, ...teacherDocSnap.data() } as Teacher);
            } else {
                notFound();
            }

            const gradesData = gradesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));
            setSalaryGrades(gradesData);

        } catch (error) {
            console.error("Error fetching data: ", error);
        } finally {
            setIsLoading(false);
        }
    }, [id]);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            setCurrentUser(user);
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
    }, [fetchData, router]);

    const getGradeName = (gradeId: string) => {
        const grade = salaryGrades.find(g => g.id === gradeId);
        return grade ? `${capitalizeWords(grade.name)} (${grade.rate.toLocaleString('uz-UZ')} so'm)` : 'N/A';
    }

    if (isLoading) {
        return (
             <div className="flex flex-col gap-8">
                <PageHeader title={t('teacher_profile_title')}>
                     <Skeleton className="h-10 w-24" />
                </PageHeader>
                <Card>
                    <CardHeader>
                        <div className="flex items-center gap-6">
                            <Skeleton className="w-24 h-24 rounded-full" />
                            <div className="space-y-2">
                                <Skeleton className="h-8 w-48" />
                                <Skeleton className="h-5 w-32" />
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                         {Array.from({ length: 6 }).map((_, i) => (
                             <div key={i} className="flex items-start gap-4">
                                <Skeleton className="w-6 h-6 rounded" />
                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-20" />
                                    <Skeleton className="h-5 w-40" />
                                </div>
                            </div>
                         ))}
                    </CardContent>
                </Card>
            </div>
        )
    }

    if (!teacher) {
        return null;
    }

    // Function to safely parse yyyy-MM-dd format without timezone issues
    const parseDateString = (dateString: string) => {
        if (!dateString) return new Date();
        const [year, month, day] = dateString.split('-').map(Number);
        return new Date(year, month - 1, day);
    }

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={t('teacher_profile_title')}>
                <div className="flex items-center gap-2">
                    <Button asChild variant="outline">
                        <Link href="/teachers">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            {t('back_to_teachers_button')}
                        </Link>
                    </Button>
                     <EditTeacherDialog teacher={teacher} salaryGrades={salaryGrades} onTeacherUpdated={fetchData}>
                        <Button>
                            <Edit className="mr-2 h-4 w-4" />
                            {t('edit_profile_button')}
                        </Button>
                    </EditTeacherDialog>
                </div>
            </PageHeader>
            <Card>
                <CardHeader>
                    <div className="flex flex-col md:flex-row items-center gap-6">
                        <Avatar className="w-24 h-24 text-3xl">
                            <AvatarImage src={teacher.avatarUrl} alt={`${teacher.firstName} ${teacher.lastName}`} />
                            <AvatarFallback>
                                {capitalizeWords(teacher.firstName)?.charAt(0)}{capitalizeWords(teacher.lastName)?.charAt(0)}
                            </AvatarFallback>
                        </Avatar>
                        <div>
                            <CardTitle className="text-3xl font-headline">{capitalizeWords(`${teacher.firstName} ${teacher.lastName}`)}</CardTitle>
                            <p className="text-lg text-muted-foreground">{capitalizeWords(teacher.department)}</p>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 pt-6">
                   <DetailItem 
                        icon={BookOpen} 
                        label={t('table_header_subject') + 's'} 
                        value={
                            <div className="flex flex-wrap gap-1">
                                {teacher.subjects && teacher.subjects.map(s => <Badge key={s}>{capitalizeWords(s)}</Badge>)}
                            </div>
                        }
                    />
                   <DetailItem icon={Phone} label={t('detail_phone_number')} value={Array.isArray(teacher.phoneNumbers) ? teacher.phoneNumbers.join(', ') : teacher.phoneNumbers} />
                   <DetailItem icon={Cake} label={t('detail_dob')} value={format(parseDateString(teacher.dateOfBirth), 'dd MMMM yyyy')} />
                   <DetailItem icon={CalendarIcon} label={t('detail_hire_date')} value={format(parseDateString(teacher.hireDate), 'dd MMMM yyyy')} />
                   <DetailItem icon={DollarSign} label={t('detail_salary_grade')} value={getGradeName(teacher.salaryGradeId)} />
                </CardContent>
            </Card>
        </div>
    )
}

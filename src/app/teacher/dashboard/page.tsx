
"use client";

import { useEffect, useState, useCallback } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, collection, query, where, getCountFromServer, getDocs } from "firebase/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Edit, Users, ArrowRight } from "lucide-react";

import { db, auth } from "@/lib/firebase";
import type { Teacher, Class } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords } from "@/lib/utils";
import { BirthdayNotification } from "@/components/dashboard/birthday-notification";
import { Button } from "@/components/ui/button";
import { EditMyProfileDialog } from "@/components/teachers/edit-my-profile-dialog";

type TeacherClass = Class & { studentCount: number };

export default function TeacherDashboardPage() {
    const [teacherData, setTeacherData] = useState<Teacher | null>(null);
    const [teacherClass, setTeacherClass] = useState<TeacherClass | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const router = useRouter();

    const fetchTeacherData = useCallback(async (currentUser: FirebaseUser) => {
        setIsLoading(true);
        try {
            const teacherDocRef = doc(db, "teachers", currentUser.uid);
            const teacherDocSnap = await getDoc(teacherDocRef);

            if (teacherDocSnap.exists()) {
                const teacher = { id: teacherDocSnap.id, ...teacherDocSnap.data() } as Teacher;
                setTeacherData(teacher);

                // Check if this teacher is a class supervisor
                const classesQuery = query(collection(db, "classes"), where("teacherId", "==", currentUser.uid));
                const classesSnapshot = await getDocs(classesQuery);

                if (!classesSnapshot.empty) {
                    const classDoc = classesSnapshot.docs[0];
                    const classData = { id: classDoc.id, ...classDoc.data() } as Class;

                    // Get student count for that class
                    const studentsQuery = query(collection(db, "students"), where("classId", "==", classData.id));
                    const studentsSnapshot = await getCountFromServer(studentsQuery);
                    const studentCount = studentsSnapshot.data().count;

                    setTeacherClass({ ...classData, studentCount });
                }

            } else {
                 if (currentUser.email !== 'samandarsuhrobjonov@gmail.com') {
                    // This might be a parent or someone else, redirect them for now
                    router.push('/login'); 
                 }
            }
        } catch (error) {
            console.error("Error fetching user data:", error);
            router.push('/login');
        } finally {
            setIsLoading(false);
        }
    }, [router]);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            if (currentUser) {
                fetchTeacherData(currentUser);
            } else {
                router.push('/login');
            }
        });

        return () => unsubscribe();
    }, [fetchTeacherData]);

    const handleProfileUpdate = () => {
        if(auth.currentUser) {
            fetchTeacherData(auth.currentUser);
        }
    }

    if (isLoading) {
        return (
            <div className="flex flex-col gap-8 p-4 md:p-8">
                <PageHeader title={<Skeleton className="h-8 w-48" />} />
                 <div className="space-y-4">
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-48 w-full" />
                </div>
            </div>
        );
    }

    if (!teacherData) {
         return (
            <div className="flex flex-col gap-8 p-4 md:p-8">
                <PageHeader title="Ruxsat yo'q" />
                <Card>
                    <CardHeader>
                        <CardTitle>Xatolik</CardTitle>
                        <CardDescription>Siz o'qituvchi sifatida ro'yxatdan o'tmagansiz yoki ma'lumotlaringizni yuklashda xatolik yuz berdi.</CardDescription>
                    </CardHeader>
                </Card>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={`Xush kelibsiz, ${capitalizeWords(teacherData.firstName)}!`}>
                 <EditMyProfileDialog teacher={teacherData} onProfileUpdated={handleProfileUpdate}>
                    <Button>
                        <Edit className="mr-2 h-4 w-4" />
                        Profilni tahrirlash
                    </Button>
                </EditMyProfileDialog>
            </PageHeader>
            <BirthdayNotification />
            
            {teacherClass && (
                 <Card className="bg-primary/10 border-primary/20">
                    <CardHeader>
                        <CardTitle className="font-headline">Mening sinfim</CardTitle>
                        <CardDescription>Siz ushbu sinfga rahbar etib tayinlangansiz.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <h3 className="text-2xl font-bold">{capitalizeWords(teacherClass.name)}</h3>
                        <div className="flex items-center text-muted-foreground mt-2">
                            <Users className="w-4 h-4 mr-2" />
                            <span>{teacherClass.studentCount} nafar o'quvchi</span>
                        </div>
                    </CardContent>
                    <CardFooter>
                         <Button asChild>
                            <Link href={`/classes/${teacherClass.id}`}>
                                Sinfni ko'rish
                                <ArrowRight className="ml-2 h-4 w-4" />
                            </Link>
                        </Button>
                    </CardFooter>
                </Card>
            )}

            <Card>
                <CardHeader>
                    <CardTitle>Boshqaruv Paneli</CardTitle>
                    <CardDescription>
                        Ushbu sahifa hozirda qayta qurilmoqda. Tez orada yangi funksiyalar qo'shiladi.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <p>Hozirda sizning asosiy ma'lumotlaringiz ko'rsatilgan. Dars jadvallari va davomat olish funksiyalari yaqin vaqt ichida qayta ishga tushiriladi.</p>
                </CardContent>
            </Card>
        </div>
    );
}

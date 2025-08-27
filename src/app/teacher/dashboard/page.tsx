
"use client";

import { useEffect, useState, useCallback } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Edit } from "lucide-react";

import { db, auth } from "@/lib/firebase";
import type { Teacher } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords } from "@/lib/utils";
import { BirthdayNotification } from "@/components/dashboard/birthday-notification";
import { Button } from "@/components/ui/button";
import { EditMyProfileDialog } from "@/components/teachers/edit-my-profile-dialog";


export default function TeacherDashboardPage() {
    const [teacherData, setTeacherData] = useState<Teacher | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const router = useRouter();

    const fetchTeacherData = useCallback(async (currentUser: FirebaseUser) => {
        try {
            const teacherDocRef = doc(db, "teachers", currentUser.uid);
            const teacherDocSnap = await getDoc(teacherDocRef);

            if (teacherDocSnap.exists()) {
                setTeacherData({ id: teacherDocSnap.id, ...teacherDocSnap.data() } as Teacher);
            } else {
                 if (currentUser.email !== 'samandarsuhrobjonov@gmail.com') {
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
                setIsLoading(false);
            }
        });

        return () => unsubscribe();
    }, [fetchTeacherData, router]);

    const handleProfileUpdate = () => {
        if(auth.currentUser) {
            fetchTeacherData(auth.currentUser);
        }
    }

    if (isLoading) {
        return (
            <div className="flex flex-col gap-8 p-4 md:p-8">
                <PageHeader title={<Skeleton className="h-8 w-48" />} />
                <Card>
                    <CardHeader>
                        <Skeleton className="h-6 w-32" />
                        <Skeleton className="h-4 w-64" />
                    </CardHeader>
                    <CardContent>
                        <Skeleton className="h-24 w-full" />
                    </CardContent>
                </Card>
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

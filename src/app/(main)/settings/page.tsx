
"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, getDocs, orderBy, query, doc, getDoc, setDoc } from "firebase/firestore";
import { PlusCircle, MoreHorizontal } from "lucide-react";
import { onAuthStateChanged, User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { db, auth } from "@/lib/firebase";
import type { SalaryGrade, Room, SchoolSettings } from "@/lib/types";
import { AddGradeDialog } from "@/components/settings/add-grade-dialog";
import { EditGradeDialog } from "@/components/settings/edit-grade-dialog";
import { DeleteGradeDialog } from "@/components/settings/delete-grade-dialog";
import { useTranslation } from "@/hooks/use-translation";
import { AddRoomDialog } from "@/components/settings/add-room-dialog";
import { EditRoomDialog } from "@/components/settings/edit-room-dialog";
import { DeleteRoomDialog } from "@/components/settings/delete-room-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

const schoolSettingsSchema = z.object({
  majorSubjectFee: z.coerce.number().min(0, "To'lov manfiy bo'lishi mumkin emas."),
});
type SchoolSettingsFormData = z.infer<typeof schoolSettingsSchema>;


export default function SettingsPage() {
  const [grades, setGrades] = useState<SalaryGrade[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSettingsSubmitting, setIsSettingsSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const { t } = useTranslation();
  const { toast } = useToast();
  const router = useRouter();

  const settingsForm = useForm<SchoolSettingsFormData>({
    resolver: zodResolver(schoolSettingsSchema),
    defaultValues: {
      majorSubjectFee: 0,
    },
  });

  const fetchSettings = useCallback(async () => {
    try {
      const settingsDoc = await getDoc(doc(db, "schoolSettings", "main"));
      if (settingsDoc.exists()) {
        const data = settingsDoc.data() as SchoolSettings;
        settingsForm.reset({ majorSubjectFee: data.majorSubjectFee || 0 });
      }
    } catch (error) {
       console.error("Error fetching school settings: ", error);
    }
  }, [settingsForm]);

  const fetchData = useCallback(async () => {
    // Not setting loading to true here to avoid flicker on refetch.
    try {
        const gradesQuery = query(collection(db, "salaryGrades"), orderBy("level"));
        const roomsQuery = query(collection(db, "rooms"), orderBy("number"));

        const [gradesSnapshot, roomsSnapshot] = await Promise.all([
            getDocs(gradesQuery),
            getDocs(roomsQuery),
        ]);
        
        const gradesData = gradesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));
        setGrades(gradesData);
        
        const roomsData = roomsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Room));
        setRooms(roomsData);

    } catch (error) {
        console.error("Error fetching settings data: ", error);
    } finally {
        setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
        setCurrentUser(user);
        if (user) {
            if (user.email !== 'samandarsuhrobjonov@gmail.com') {
                router.push('/teacher/dashboard');
                return;
            }
            fetchData();
            fetchSettings();
        } else {
            router.push('/login');
            setIsLoading(false);
        }
    });
    return () => unsubscribe();
  }, [fetchData, fetchSettings, router]);
  
  const onSettingsSubmit = async (data: SchoolSettingsFormData) => {
    setIsSettingsSubmitting(true);
    try {
      await setDoc(doc(db, "schoolSettings", "main"), data, { merge: true });
      toast({
        title: "Muvaffaqiyatli!",
        description: "Umumiy sozlamalar yangilandi.",
      });
    } catch (error) {
       console.error("Error updating school settings: ", error);
       toast({
        variant: "destructive",
        title: "Xatolik!",
        description: "Sozlamalarni yangilashda xatolik yuz berdi.",
      });
    } finally {
        setIsSettingsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('settings_title')} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        <Card>
            <CardHeader>
                <CardTitle>Umumiy sozlamalar</CardTitle>
                <CardDescription>Maktab bo'yicha umumiy sozlamalar.</CardDescription>
            </CardHeader>
            <Form {...settingsForm}>
                <form onSubmit={settingsForm.handleSubmit(onSettingsSubmit)}>
                    <CardContent className="space-y-4">
                         <FormField
                            control={settingsForm.control}
                            name="majorSubjectFee"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Asosiy fanlar uchun oylik to'lov</FormLabel>
                                <FormControl>
                                    <Input type="number" placeholder="250000" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                            />
                    </CardContent>
                    <CardFooter className="border-t px-6 py-4">
                       <Button type="submit" disabled={isSettingsSubmitting}>
                         {isSettingsSubmitting ? "Saqlanmoqda..." : "Saqlash"}
                       </Button>
                    </CardFooter>
                </form>
            </Form>
        </Card>
        
        <Card>
            <CardHeader>
                <CardTitle>{t('salary_grades_title')}</CardTitle>
                <CardDescription>{t('salary_grades_description')}</CardDescription>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t('table_header_level')}</TableHead>
                            <TableHead>{t('table_header_grade_name')}</TableHead>
                            <TableHead>{t('table_header_rate_per_lesson')}</TableHead>
                            <TableHead>
                                <span className="sr-only">{t('table_header_actions')}</span>
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            Array.from({ length: 4 }).map((_, i) => (
                                <TableRow key={i}>
                                    <TableCell><Skeleton className="h-5 w-10" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                    <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                                </TableRow>
                            ))
                        ) : grades.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center">
                                    Ma'lumotlar topilmadi. Birinchisini qo'shing.
                                </TableCell>
                            </TableRow>
                        ) : grades.map((grade) => (
                            <TableRow key={grade.id}>
                                <TableCell className="font-medium">{grade.level}</TableCell>
                                <TableCell>{grade.name}</TableCell>
                                <TableCell>{grade.rate.toLocaleString('uz-UZ')} so'm</TableCell>
                                <TableCell className="text-right">
                                    <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button size="icon" variant="ghost">
                                        <MoreHorizontal className="h-4 w-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent>
                                        <EditGradeDialog grade={grade} onGradeUpdated={fetchData}>
                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>{t('dropdown_edit')}</DropdownMenuItem>
                                        </EditGradeDialog>
                                        <DeleteGradeDialog gradeId={grade.id} gradeName={grade.name} onGradeDeleted={fetchData}>
                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">{t('dropdown_delete')}</DropdownMenuItem>
                                        </DeleteGradeDialog>
                                    </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
            <CardFooter className="border-t px-6 py-4">
                <AddGradeDialog onGradeAdded={fetchData} />
            </CardFooter>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Xonalar</CardTitle>
                <CardDescription>Maktabdagi mavjud xonalarni boshqaring.</CardDescription>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Raqami</TableHead>
                            <TableHead>Xona Nomi</TableHead>
                            <TableHead>
                                <span className="sr-only">{t('table_header_actions')}</span>
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            Array.from({ length: 4 }).map((_, i) => (
                                <TableRow key={i}>
                                    <TableCell><Skeleton className="h-5 w-12" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-full" /></TableCell>
                                    <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                                </TableRow>
                            ))
                        ) : rooms.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={3} className="h-24 text-center">
                                    Xonalar topilmadi. Birinchisini qo'shing.
                                </TableCell>
                            </TableRow>
                        ) : rooms.map((room) => (
                            <TableRow key={room.id}>
                                <TableCell className="font-medium">{room.number}</TableCell>
                                <TableCell>{room.name}</TableCell>
                                <TableCell className="text-right">
                                    <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button size="icon" variant="ghost">
                                        <MoreHorizontal className="h-4 w-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent>
                                        <EditRoomDialog room={room} onRoomUpdated={fetchData}>
                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>Tahrirlash</DropdownMenuItem>
                                        </EditRoomDialog>
                                        <DeleteRoomDialog roomId={room.id} roomName={`${room.number} - ${room.name}`} onRoomDeleted={fetchData}>
                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">O'chirish</DropdownMenuItem>
                                        </DeleteRoomDialog>
                                    </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
            <CardFooter className="border-t px-6 py-4">
                <AddRoomDialog onRoomAdded={fetchData} />
            </CardFooter>
        </Card>
      </div>
    </div>
  );
}

    
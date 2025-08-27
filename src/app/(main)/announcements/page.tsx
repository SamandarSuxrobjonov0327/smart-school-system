
"use client";

import { useState, useEffect, useCallback } from "react";
import { collection, getDocs, addDoc, serverTimestamp, query, writeBatch, doc } from "firebase/firestore";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Megaphone, X } from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";

import { db, auth } from "@/lib/firebase";
import type { Teacher, Student, Class } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { createNotification } from "@/ai/flows/create-notification";
import { sendMessage } from "@/ai/flows/send-message";

type TargetAudience = "all_teachers" | "all_parents_telegram" | "specific_teachers" | "specific_parents_telegram";

const announcementSchema = z.object({
  title: z.string().min(1, "Sarlavha kiritilishi shart."),
  message: z.string().min(1, "Xabar matni bo'sh bo'lishi mumkin emas."),
  audience: z.string().min(1, "Auditoriya tanlanishi shart."),
});

type AnnouncementFormData = z.infer<typeof announcementSchema>;

export default function AnnouncementsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedTeachers, setSelectedTeachers] = useState<Teacher[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<Student[]>([]);
  const { toast } = useToast();
  const router = useRouter();

  const form = useForm<AnnouncementFormData>({
    resolver: zodResolver(announcementSchema),
    defaultValues: {
      title: "",
      message: "",
      audience: "",
    },
  });
  const watchedAudience = form.watch("audience") as TargetAudience | undefined;

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [teachersSnap, studentsSnap, classesSnap] = await Promise.all([
        getDocs(query(collection(db, "teachers"))),
        getDocs(query(collection(db, "students"))),
        getDocs(query(collection(db, "classes")))
      ]);
      setTeachers(teachersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher)));
      setStudents(studentsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)));
      setClasses(classesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({ variant: "destructive", title: "Ma'lumotlarni yuklashda xatolik!" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
     const unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
            if (user.email !== 'samandarsuhrobjonov@gmail.com') {
                router.push('/teacher/dashboard');
                return;
            }
            fetchData();
        } else {
            router.push('/login');
        }
    });
    return () => unsubscribe();
  }, [fetchData, router]);
  
  const handleSelectTeacher = (teacher: Teacher) => {
    setSelectedTeachers(prev => 
        prev.find(t => t.id === teacher.id) 
        ? prev.filter(t => t.id !== teacher.id) 
        : [...prev, teacher]
    );
  };
  
  const handleSelectStudent = (student: Student) => {
    setSelectedStudents(prev => 
        prev.find(s => s.id === student.id) 
        ? prev.filter(s => s.id !== student.id) 
        : [...prev, student]
    );
  };

  const onSubmit = async (data: AnnouncementFormData) => {
    setIsSending(true);

    const currentUser = auth.currentUser;
    if (!currentUser) {
        toast({ variant: "destructive", title: "Xatolik!", description: "Foydalanuvchi avtorizatsiyadan o'tmagan."});
        setIsSending(false);
        return;
    }
    
    const messageTitle = `*${data.title}*`;
    const telegramMessage = `${messageTitle}\n\n${data.message}`;

    try {
        if (data.audience === 'all_teachers') {
            await createNotification({
                title: data.title,
                description: data.message,
                type: 'info',
                userId: null,
                targetRole: 'teacher',
            });
            toast({
                title: "E'lon yuborildi!",
                description: `Sizning e'loningiz barcha o'qituvchilarga muvaffaqiyatli yuborildi.`
            });
        } else if (data.audience === 'specific_teachers') {
            const targetUserIds = selectedTeachers.map(t => t.id);
            if (targetUserIds.length === 0) {
                 toast({ variant: "destructive", title: "O'qituvchi tanlanmagan!", description: "Iltimos, kamida bitta o'qituvchi tanlang."});
                 setIsSending(false);
                 return;
            }
            
            const batch = writeBatch(db);
            targetUserIds.forEach(userId => {
                const notificationRef = doc(collection(db, "notifications"));
                batch.set(notificationRef, {
                    title: data.title,
                    description: data.message,
                    type: 'info',
                    userId: userId,
                    read: false,
                    createdAt: serverTimestamp(),
                });
            });
            await batch.commit();

            toast({
                title: "E'lon yuborildi!",
                description: `Sizning e'loningiz ${targetUserIds.length} nafar o'qituvchiga muvaffaqiyatli yuborildi.`
            });
        } else if (data.audience === 'all_parents_telegram') {
            const telegramChatIds = students.map(s => s.telegramChatId).filter(id => !!id) as string[];
            const uniqueChatIds = [...new Set(telegramChatIds)];
            const telegramPromises = uniqueChatIds.map(chatId => sendMessage({ chatId, text: telegramMessage }));
            await Promise.all(telegramPromises);
            toast({
                title: "E'lon Telegram orqali yuborildi!",
                description: `Sizning e'loningiz ${uniqueChatIds.length} nafar ota-onaga muvaffaqiyatli yuborildi.`
            });
        } else if (data.audience === 'specific_parents_telegram') {
             const telegramChatIds = selectedStudents.map(s => s.telegramChatId).filter(id => !!id) as string[];
              if (selectedStudents.length === 0) {
                 toast({ variant: "destructive", title: "O'quvchi tanlanmagan!", description: "Iltimos, kamida bitta o'quvchi tanlang."});
                 setIsSending(false);
                 return;
            }
            const uniqueChatIds = [...new Set(telegramChatIds)];
            if (uniqueChatIds.length === 0) {
                toast({ variant: "destructive", title: "Qabul qiluvchilar topilmadi!", description: "Tanlangan o'quvchilar orasida Telegramga ulangan ota-onalar yo'q." });
                setIsSending(false);
                return;
            }
            const telegramPromises = uniqueChatIds.map(chatId => sendMessage({ chatId, text: telegramMessage }));
            await Promise.all(telegramPromises);
             toast({
                title: "E'lon Telegram orqali yuborildi!",
                description: `Sizning e'loningiz ${uniqueChatIds.length} nafar ota-onaga muvaffaqiyatli yuborildi.`
            });
        }
        
        form.reset();
        setSelectedTeachers([]);
        setSelectedStudents([]);

    } catch (error) {
        console.error("Error sending announcement:", error);
        toast({ variant: "destructive", title: "Xatolik!", description: "E'lon yuborishda xatolik yuz berdi." });
    } finally {
        setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="E'lonlar va Xabarlar" />

      <Card>
        <CardHeader>
          <CardTitle>Yangi Xabar Yuborish</CardTitle>
          <CardDescription>
            Maktab hamjamiyatiga (o'qituvchilar yoki ota-onalarga) e'lonlar yuboring.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                     <FormField
                        control={form.control}
                        name="audience"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Qabul qiluvchi</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Auditoriyani tanlang..." />
                                </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    <SelectItem value="all_teachers">Barcha o'qituvchilarga (sayt orqali)</SelectItem>
                                    <SelectItem value="specific_teachers">Tanlangan o'qituvchilarga (sayt orqali)</SelectItem>
                                    <SelectItem value="all_parents_telegram">Barcha ota-onalarga (Telegram orqali)</SelectItem>
                                    <SelectItem value="specific_parents_telegram">Tanlangan o'quvchilarning ota-onalariga (Telegram orqali)</SelectItem>
                                </SelectContent>
                            </Select>
                            <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="title"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Sarlavha</FormLabel>
                                <FormControl>
                                    <Input placeholder="Masalan: Muhim E'lon" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>
               
                {isLoading && (watchedAudience === 'specific_teachers' || watchedAudience === 'specific_parents_telegram') && (
                     <Skeleton className="h-48 w-full" />
                )}

                {!isLoading && watchedAudience === 'specific_teachers' && (
                    <div>
                        <FormLabel>O'qituvchilarni tanlang</FormLabel>
                         <Command className="rounded-lg border shadow-md mt-2">
                            <CommandInput placeholder="O'qituvchini qidirish..." />
                            <CommandList>
                                <CommandEmpty>O'qituvchi topilmadi.</CommandEmpty>
                                <CommandGroup className="max-h-48 overflow-y-auto">
                                {teachers.map((teacher) => (
                                    <CommandItem
                                        key={teacher.id}
                                        value={`${teacher.firstName} ${teacher.lastName}`}
                                        onSelect={() => handleSelectTeacher(teacher)}
                                        className="cursor-pointer"
                                    >
                                       <div className="mr-2 h-4 w-4 rounded-sm border flex items-center justify-center">
                                            {selectedTeachers.some(t => t.id === teacher.id) && <div className="h-2 w-2 rounded-sm bg-primary" />}
                                       </div>
                                       <span>{teacher.firstName} {teacher.lastName}</span>
                                    </CommandItem>
                                ))}
                                </CommandGroup>
                            </CommandList>
                        </Command>
                        <div className="pt-2 flex flex-wrap gap-1">
                            {selectedTeachers.map(t => (
                                <Badge key={t.id} variant="secondary">
                                    {t.firstName} {t.lastName}
                                    <button onClick={() => handleSelectTeacher(t)} className="ml-1 rounded-full p-0.5 hover:bg-destructive/20"><X className="h-3 w-3"/></button>
                                </Badge>
                            ))}
                        </div>
                    </div>
                )}
                
                 {!isLoading && watchedAudience === 'specific_parents_telegram' && (
                     <div>
                        <FormLabel>O'quvchilarni tanlang (xabar ularning ota-onasiga yuboriladi)</FormLabel>
                         <Command className="rounded-lg border shadow-md mt-2">
                            <CommandInput placeholder="O'quvchini qidirish..." />
                            <CommandList>
                                <CommandEmpty>O'quvchi topilmadi.</CommandEmpty>
                                <CommandGroup className="max-h-48 overflow-y-auto">
                                {students.map((student) => (
                                    <CommandItem
                                        key={student.id}
                                        value={`${student.firstName} ${student.lastName}`}
                                        onSelect={() => handleSelectStudent(student)}
                                        className="cursor-pointer"
                                    >
                                       <div className="mr-2 h-4 w-4 rounded-sm border flex items-center justify-center">
                                            {selectedStudents.some(s => s.id === student.id) && <div className="h-2 w-2 rounded-sm bg-primary" />}
                                       </div>
                                       <span>{student.firstName} {student.lastName}</span>
                                    </CommandItem>
                                ))}
                                </CommandGroup>
                            </CommandList>
                        </Command>
                         <div className="pt-2 flex flex-wrap gap-1">
                            {selectedStudents.map(s => (
                                <Badge key={s.id} variant="secondary">
                                    {s.firstName} {s.lastName}
                                    <button onClick={() => handleSelectStudent(s)} className="ml-1 rounded-full p-0.5 hover:bg-destructive/20"><X className="h-3 w-3"/></button>
                                </Badge>
                            ))}
                        </div>
                    </div>
                )}


                <FormField
                    control={form.control}
                    name="message"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Xabar Matni</FormLabel>
                        <FormControl>
                            <Textarea
                            placeholder="Hurmatli ota-onalar..."
                            className="min-h-[120px]"
                            {...field}
                            />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />

                <div className="flex justify-end">
                    <Button type="submit" disabled={isSending}>
                        <Megaphone className="mr-2 h-4 w-4" />
                        {isSending ? "Yuborilmoqda..." : "Xabarni Yuborish"}
                    </Button>
                </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

    
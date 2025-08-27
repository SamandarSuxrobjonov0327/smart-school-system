
"use client";

import { useEffect, useState, useCallback } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, getDocs, where, addDoc, serverTimestamp, getDoc } from "firebase/firestore";
import { Bell, AlertTriangle, CheckCircle, Info, HandCoins } from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns';
import { uz, ru, enUS } from 'date-fns/locale';

import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Notification, Teacher, SalaryGrade, Student, Class } from '@/lib/types'
import { db, auth } from "@/lib/firebase";
import { cn, capitalizeWords } from '@/lib/utils'
import { useTranslation } from '@/hooks/use-translation'
import { Skeleton } from "../ui/skeleton";
import { ScrollArea } from "../ui/scroll-area";
import { useToast } from "@/hooks/use-toast";

const locales: Record<string, Locale> = { en: enUS, ru, uz };

const notificationIcons: Record<Notification['type'], React.ReactNode> = {
  alert: <AlertTriangle className="h-5 w-5 text-destructive" />,
  info: <Info className="h-5 w-5 text-blue-500" />,
  request: <CheckCircle className="h-5 w-5 text-primary" />,
}

export function NotificationsPanel() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { t, locale } = useTranslation();
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'teacher' | 'parent' | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        let role: 'admin' | 'teacher' | 'parent' = 'parent';
        if (user.email === 'samandarsuhrobjonov@gmail.com') {
            role = 'admin';
        } else {
            const teacherDoc = await getDoc(doc(db, "teachers", user.uid));
            if (teacherDoc.exists()) {
                role = 'teacher';
            }
        }
        setUserRole(role);
        
        let notificationsQuery;
        if (role === 'admin') {
            notificationsQuery = query(collection(db, "notifications"), orderBy("createdAt", "desc"));
        } else {
            notificationsQuery = query(
                collection(db, "notifications"), 
                where("userId", "in", [user.uid, null]),
            );
        }

        const unsubscribe = onSnapshot(notificationsQuery, (snapshot) => {
            const fetchedNotifications = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                createdAt: doc.data().createdAt?.toDate() || new Date()
            } as Notification));
            
            let finalNotifications = fetchedNotifications;

            if (role === 'teacher') {
                finalNotifications = fetchedNotifications.filter(n => n.userId === user.uid || (n.userId === null && n.targetRole === 'teacher'));
            }
            
            finalNotifications.sort((a,b) => b.createdAt.getTime() - a.createdAt.getTime());
            
            setNotifications(finalNotifications);
            setIsLoading(false);
        }, (error) => {
            console.error("Error fetching notifications: ", error);
            setIsLoading(false);
        });

        return () => unsubscribe();

      } else {
        setIsLoading(false);
        setNotifications([]);
        setUserRole(null);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  const handleMarkAsRead = async (id: string) => {
    if (isProcessing) return;
    const notificationRef = doc(db, "notifications", id);
    try {
      await updateDoc(notificationRef, { read: true });
    } catch (error) {
      console.error("Error marking notification as read: ", error);
    }
  };
  
  const handleCalculateSalary = async (notification: Notification, closeDialog: () => void) => {
      const { metadata } = notification;
      if (!metadata || !metadata.teacherId || !metadata.classId || !metadata.date) {
        toast({ variant: "destructive", title: "Xatolik", description: "Maosh hisoblash uchun ma'lumotlar to'liq emas." });
        return;
      }
      setIsProcessing(true);

      try {
          const [teacherSnap, studentsSnap, gradeSnap, classSnap] = await Promise.all([
              getDoc(doc(db, "teachers", metadata.teacherId)),
              getDocs(query(collection(db, "students"), where("classId", "==", metadata.classId))),
              getDocs(collection(db, "salaryGrades")),
              getDoc(doc(db, "classes", metadata.classId))
          ]);
          
          if (!teacherSnap.exists() || !classSnap.exists()) {
              throw new Error("O'qituvchi yoki sinf topilmadi.");
          }

          const teacher = teacherSnap.data() as Teacher;
          const salaryGrades = gradeSnap.docs.map(d => ({id: d.id, ...d.data()} as SalaryGrade));
          const teacherGrade = salaryGrades.find(g => g.id === teacher.salaryGradeId);
          const rate = teacherGrade?.rate || 0;
          const studentCount = studentsSnap.size;

          if (rate === 0 || studentCount === 0) {
              toast({ title: "Ma'lumot yo'q", description: "Stavka yoki o'quvchilar soni nolga teng bo'lgani uchun maosh hisoblanmadi."});
              return;
          }

          const lessonSalary = studentCount * rate;

          await addDoc(collection(db, "transactions"), {
              amount: lessonSalary,
              classId: metadata.classId,
              className: (classSnap.data() as Class).name,
              createdAt: serverTimestamp(),
              date: metadata.date,
              paymentMethod: "system", // This is an internal transaction
              receivedBy: "admin",
              status: "confirmed",
              studentId: `manual_salary_${metadata.teacherId}`,
              studentName: `Salary: ${teacher.firstName} ${teacher.lastName} - ${metadata.subject}`,
              type: 'manual_salary_calculation'
          });

          toast({
              title: "Muvaffaqiyatli!",
              description: `${teacher.firstName} ${teacher.lastName} uchun ${lessonSalary.toLocaleString('uz-UZ')} so'm maosh hisoblandi.`
          });
          
          await handleMarkAsRead(notification.id);
          closeDialog();

      } catch (error) {
          console.error("Error manually calculating salary:", error);
          toast({ variant: "destructive", title: "Xatolik", description: "Maosh hisoblashda xatolik yuz berdi." });
      } finally {
        setIsProcessing(false);
      }
  }


  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="border-0 shadow-none">
      <div className="p-6 pb-3">
        <h3 className="text-lg font-medium">{t('notifications_title')}</h3>
        <p className="text-sm text-muted-foreground">
          {t('notifications_unread').replace('{count}', unreadCount.toString())}
        </p>
      </div>
      <div className="p-0">
        <ScrollArea className="h-96">
            <div className="p-2 space-y-2">
            {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)
            ) : notifications.length === 0 ? (
                <div className="text-center text-muted-foreground p-8">Bildirishnomalar yo'q.</div>
            ) : (
                notifications.map((notification) => (
                <AlertDialog key={notification.id} onOpenChange={(open) => {
                    if (!open && !notification.read) {
                        handleMarkAsRead(notification.id);
                    }
                }}>
                    <AlertDialogTrigger asChild>
                         <div
                            className={cn(
                            "flex items-start gap-4 rounded-lg border p-3 text-sm cursor-pointer hover:bg-secondary/50",
                            !notification.read && "bg-secondary"
                            )}
                        >
                            <div className="mt-1">{notificationIcons[notification.type]}</div>
                            <div className="grid gap-1">
                            <p className="font-semibold">{notification.title}</p>
                            <p className="text-muted-foreground">{notification.description}</p>
                            <p className="text-xs text-muted-foreground">
                                {formatDistanceToNow(new Date(notification.createdAt as any), { addSuffix: true, locale: locales[locale] })}
                            </p>
                            </div>
                            {!notification.read && (
                                <div className="w-2 h-2 rounded-full bg-primary self-center ml-auto shrink-0"></div>
                            )}
                        </div>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>{notification.title}</AlertDialogTitle>
                            <AlertDialogDescription>
                                {notification.description}
                                {notification.metadata && (
                                    <div className="mt-4 text-xs space-y-1 text-foreground border-t pt-2">
                                        <p><strong>Sana:</strong> {notification.metadata.date}</p>
                                        <p><strong>Dars:</strong> {notification.metadata.period}-soat</p>
                                        <p><strong>Fan:</strong> {capitalizeWords(notification.metadata.subject || '')}</p>
                                    </div>
                                )}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                             <AlertDialogCancel disabled={isProcessing}>Yopish</AlertDialogCancel>
                             {notification.type === 'alert' && notification.metadata?.teacherId && userRole === 'admin' && (
                                <AlertDialogAction
                                    disabled={isProcessing}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        handleCalculateSalary(notification, () => {
                                            // This is a bit of a hack to close the dialog.
                                            // The best way would be to control the `open` state from here.
                                            (document.querySelector('[data-radix-alert-dialog-cancel]') as HTMLElement)?.click();
                                        })
                                    }}
                                >
                                    <HandCoins className="mr-2 h-4 w-4" />
                                    {isProcessing ? "Hisoblanmoqda..." : "Baribir maosh hisoblash"}
                                </AlertDialogAction>
                             )}
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
                ))
            )}
            </div>
        </ScrollArea>
      </div>
    </div>
  )
}

    
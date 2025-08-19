
"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, getDocs, query, where, doc, getDoc } from "firebase/firestore";
import { format } from "date-fns";
import { UtensilsCrossed, Edit, Users } from "lucide-react";
import { onAuthStateChanged, User } from "firebase/auth";
import { useRouter } from "next/navigation";

import { db, auth } from "@/lib/firebase";
import type { AttendanceRecord, KitchenMenu, KitchenDuty, Teacher } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { EditMenuDialog } from "@/components/kitchen/edit-menu-dialog";
import { EditDutyDialog } from "@/components/kitchen/edit-duty-dialog";
import { capitalizeWords } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { ScrollArea } from "@/components/ui/scroll-area";

const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const mealTimes = ["breakfast", "lunch", "snack", "dinner"];

export default function KitchenSchedulePage() {
  const [menu, setMenu] = useState<KitchenMenu[]>([]);
  const [duties, setDuties] = useState<KitchenDuty[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [presentStudents, setPresentStudents] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const { t } = useTranslation();
  const router = useRouter();

  const fetchPresentStudents = useCallback(async () => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    try {
      const attendanceSnapshot = await getDocs(query(collection(db, "attendance"), where("date", "==", todayStr)));
      
      let studentSet = new Set<string>();

      if (!attendanceSnapshot.empty) {
        const attendanceDocs = attendanceSnapshot.docs.map(doc => doc.data() as AttendanceRecord);
        
        for (const record of attendanceDocs) {
             const studentIds = Object.keys(record.records);
             for (const studentId of studentIds) {
                const status = record.records[studentId]?.[0]; // Check first period status
                if (status === 'present' || status === 'late') {
                    studentSet.add(studentId);
                }
             }
        }
      }
      setPresentStudents(studentSet.size);

    } catch (error) {
      console.error("Error fetching attendance data:", error);
    }
  }, []);

  const fetchData = useCallback(async () => {
    setIsDataLoading(true);
    try {
        const [menuSnapshot, dutiesSnapshot, teachersSnapshot] = await Promise.all([
            Promise.all(daysOfWeek.map(day => getDoc(doc(db, "kitchenMenu", day)))),
            getDocs(collection(db, "kitchenDuties")),
            getDocs(collection(db, "teachers"))
        ]);
        
        const menuData = menuSnapshot.map(docSnap => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                return { 
                    id: docSnap.id, 
                    ...data,
                    breakfast: capitalizeWords(data.breakfast),
                    lunch: capitalizeWords(data.lunch),
                    snack: capitalizeWords(data.snack),
                    dinner: capitalizeWords(data.dinner),
                 } as KitchenMenu;
            }
            return { id: docSnap.id, day: docSnap.id, breakfast: '-', lunch: '-', snack: '-', dinner: '-' } as KitchenMenu;
        });
        setMenu(menuData);

        setDuties(dutiesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as KitchenDuty)));
        setTeachers(teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher)));

    } catch (error) {
        console.error("Error fetching kitchen data:", error);
    } finally {
        setIsDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const fetchAll = async () => {
        setIsLoading(true);
        await Promise.all([fetchPresentStudents(), fetchData()]);
        setIsLoading(false);
    }
    
    const unsubscribe = onAuthStateChanged(auth, (user: User | null) => {
        if (user) {
            if (user.email !== 'samandarsuhrobjonov@gmail.com') {
                router.push('/teacher/dashboard');
                return;
            }
            fetchAll();
        } else {
            router.push('/login');
            setIsLoading(false);
            setIsDataLoading(false);
        }
    });
    
    return () => unsubscribe();
  }, [fetchPresentStudents, fetchData, router]);
  
  const getTeacherName = (teacherId: string) => {
    const teacher = teachers.find(t => t.id === teacherId);
    return teacher ? capitalizeWords(`${teacher.firstName} ${teacher.lastName}`) : 'N/A';
  }

  const getDutyTeachers = (day: string, meal: string) => {
    const duty = duties.find(d => d.day === day && d.meal === meal);
    if (!duty || !duty.teacherIds) return ["-", "-"];
    return [
      getTeacherName(duty.teacherIds[0]),
      duty.teacherIds[1] ? getTeacherName(duty.teacherIds[1]) : "-"
    ];
  };


  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('kitchen_schedule_title')} />

      <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
                <CardTitle>{t('todays_overview_title')}</CardTitle>
                <CardDescription>{t('todays_overview_description')}</CardDescription>
            </div>
            <div className="flex items-center gap-4 p-4 rounded-lg bg-secondary">
                <UtensilsCrossed className="w-8 h-8 text-primary" />
                <div className="text-right">
                    <p className="text-sm text-muted-foreground">{t('present_students')}</p>
                    {isLoading ? <Skeleton className="h-8 w-16" /> : 
                        <p className="text-3xl font-bold">{presentStudents}</p>
                    }
                </div>
            </div>
          </CardHeader>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{t('weekly_menu_title')}</CardTitle>
            <CardDescription>
              {t('weekly_menu_description')}
            </CardDescription>
          </div>
          <EditMenuDialog currentMenu={menu} onMenuUpdated={fetchData}>
            <Button variant="outline">
              <Edit className="mr-2 h-4 w-4" />
              {t('edit_menu_button')}
            </Button>
          </EditMenuDialog>
        </CardHeader>
        <CardContent>
             <ScrollArea className="w-full whitespace-nowrap">
                {isDataLoading ? (
                     <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead><Skeleton className="h-5 w-24" /></TableHead>
                                <TableHead><Skeleton className="h-5 w-32" /></TableHead>
                                <TableHead><Skeleton className="h-5 w-32" /></TableHead>
                                <TableHead><Skeleton className="h-5 w-32" /></TableHead>
                                <TableHead><Skeleton className="h-5 w-32" /></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {Array.from({length: 5}).map((_, i) => (
                                <TableRow key={i}>
                                    <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                                    <TableCell><Skeleton className="h-6 w-full" /></TableCell>
                                    <TableCell><Skeleton className="h-6 w-full" /></TableCell>
                                    <TableCell><Skeleton className="h-6 w-full" /></TableCell>
                                    <TableCell><Skeleton className="h-6 w-full" /></TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                     </Table>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-[150px]">{t('day_header')}</TableHead>
                                <TableHead>{t('breakfast_header')}</TableHead>
                                <TableHead>{t('lunch_header')}</TableHead>
                                <TableHead>{t('snack_header')}</TableHead>
                                <TableHead>{t('dinner_header')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {menu.map((item) => (
                                <TableRow key={item.id}>
                                    <TableCell className="font-semibold">{t(item.day.toLowerCase() as any)}</TableCell>
                                    <TableCell>{item.breakfast}</TableCell>
                                    <TableCell>{item.lunch}</TableCell>
                                    <TableCell>{item.snack}</TableCell>
                                    <TableCell>{item.dinner}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
             </ScrollArea>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{t('weekly_duty_roster_title')}</CardTitle>
            <CardDescription>
              {t('weekly_duty_roster_description')}
            </CardDescription>
          </div>
           <EditDutyDialog currentDuties={duties} teachers={teachers} onDutyUpdated={fetchData}>
            <Button variant="outline">
                <Users className="mr-2 h-4 w-4" />
                {t('edit_duty_roster_button')}
            </Button>
          </EditDutyDialog>
        </CardHeader>
        <CardContent>
            <ScrollArea className="w-full whitespace-nowrap">
                {isDataLoading ? (
                    <Skeleton className="h-48 w-full" />
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-[150px]">{t('day_header')}</TableHead>
                                <TableHead>{t('breakfast_header')}</TableHead>
                                <TableHead>{t('lunch_header')}</TableHead>
                                <TableHead>{t('snack_header')}</TableHead>
                                <TableHead>{t('dinner_header')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {daysOfWeek.map(day => (
                                <TableRow key={day}>
                                    <TableCell className="font-semibold">{t(day.toLowerCase() as any)}</TableCell>
                                    {mealTimes.map(meal => {
                                        const [teacher1, teacher2] = getDutyTeachers(day, meal);
                                        return (
                                            <TableCell key={meal}>
                                                <div>{teacher1}</div>
                                                <div>{teacher2}</div>
                                            </TableCell>
                                        )
                                    })}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </ScrollArea>
        </CardContent>
      </Card>

    </div>
  );
}

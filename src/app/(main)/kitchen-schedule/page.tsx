
"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, getDocs, query, where, doc, getDoc } from "firebase/firestore";
import { format } from "date-fns";
import { UtensilsCrossed, Edit } from "lucide-react";

import { db } from "@/lib/firebase";
import type { AttendanceRecord, KitchenMenu } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { EditMenuDialog } from "@/components/kitchen/edit-menu-dialog";

const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export default function KitchenSchedulePage() {
  const [menu, setMenu] = useState<KitchenMenu[]>([]);
  const [presentStudents, setPresentStudents] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isMenuLoading, setIsMenuLoading] = useState(true);

  const fetchPresentStudents = useCallback(async () => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    try {
      const attendanceSnapshot = await getDocs(query(collection(db, "attendance"), where("date", "==", todayStr)));
      
      let totalPresent = 0;
      let totalStudentsWithRecords = 0;
      const studentSet = new Set<string>();

      if (!attendanceSnapshot.empty) {
        const attendanceDocs = attendanceSnapshot.docs.map(doc => doc.data() as AttendanceRecord);
        
        for (const record of attendanceDocs) {
             const studentIds = Object.keys(record.records);
             totalStudentsWithRecords += studentIds.length;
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

  const fetchMenu = useCallback(async () => {
    setIsMenuLoading(true);
    try {
        const menuData: KitchenMenu[] = [];
        for (const day of daysOfWeek) {
            const docRef = doc(db, "kitchenMenu", day);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                menuData.push({ id: docSnap.id, ...docSnap.data() } as KitchenMenu);
            } else {
                menuData.push({ id: day, day, breakfast: '-', lunch: '-', snack: '-', dinner: '-' });
            }
        }
        setMenu(menuData);
    } catch (error) {
        console.error("Error fetching menu:", error);
    } finally {
        setIsMenuLoading(false);
    }
  }, []);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    await Promise.all([fetchPresentStudents(), fetchMenu()]);
    setIsLoading(false);
  }, [fetchPresentStudents, fetchMenu]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Kitchen Schedule" />

      <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
                <CardTitle>Today's Overview</CardTitle>
                <CardDescription>Number of students present today.</CardDescription>
            </div>
            <div className="flex items-center gap-4 p-4 rounded-lg bg-secondary">
                <UtensilsCrossed className="w-8 h-8 text-primary" />
                <div className="text-right">
                    <p className="text-sm text-muted-foreground">Present Students</p>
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
            <CardTitle>Weekly Kitchen Menu</CardTitle>
            <CardDescription>
              The planned menu for the school kitchen for the week.
            </CardDescription>
          </div>
          <EditMenuDialog currentMenu={menu} onMenuUpdated={fetchMenu}>
            <Button variant="outline">
              <Edit className="mr-2 h-4 w-4" />
              Edit Menu
            </Button>
          </EditMenuDialog>
        </CardHeader>
        <CardContent>
            {isMenuLoading ? (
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
                            <TableHead className="w-[150px]">Day</TableHead>
                            <TableHead>Breakfast</TableHead>
                            <TableHead>Lunch</TableHead>
                            <TableHead>Snack</TableHead>
                            <TableHead>Dinner</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {menu.map((item) => (
                            <TableRow key={item.id}>
                                <TableCell className="font-semibold">{item.day}</TableCell>
                                <TableCell>{item.breakfast}</TableCell>
                                <TableCell>{item.lunch}</TableCell>
                                <TableCell>{item.snack}</TableCell>
                                <TableCell>{item.dinner}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}
        </CardContent>
      </Card>
    </div>
  );
}

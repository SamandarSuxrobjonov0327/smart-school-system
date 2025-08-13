
"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { PlusCircle, MoreHorizontal } from "lucide-react";
import { onAuthStateChanged, User } from "firebase/auth";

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
import type { SalaryGrade } from "@/lib/types";
import { AddGradeDialog } from "@/components/settings/add-grade-dialog";
import { EditGradeDialog } from "@/components/settings/edit-grade-dialog";
import { DeleteGradeDialog } from "@/components/settings/delete-grade-dialog";
import { useTranslation } from "@/hooks/use-translation";


export default function SettingsPage() {
  const [grades, setGrades] = useState<SalaryGrade[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const { t } = useTranslation();

  const fetchGrades = async () => {
    // Not setting loading to true here to avoid flicker on refetch.
    try {
        const q = query(collection(db, "salaryGrades"), orderBy("level"));
        const querySnapshot = await getDocs(q);
        const gradesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));
        setGrades(gradesData);
    } catch (error) {
        console.error("Error fetching salary grades: ", error);
    } finally {
        setIsLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
        setCurrentUser(user);
        if (user) {
            fetchGrades();
        } else {
            setIsLoading(false);
        }
    });
    return () => unsubscribe();
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('settings_title')} />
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
                                    <EditGradeDialog grade={grade} onGradeUpdated={fetchGrades}>
                                        <DropdownMenuItem onSelect={(e) => e.preventDefault()}>{t('dropdown_edit')}</DropdownMenuItem>
                                    </EditGradeDialog>
                                    <DeleteGradeDialog gradeId={grade.id} gradeName={grade.name} onGradeDeleted={fetchGrades}>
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
            <AddGradeDialog onGradeAdded={fetchGrades} />
        </CardFooter>
      </Card>
    </div>
  );
}

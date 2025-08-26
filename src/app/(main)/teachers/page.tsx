
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import Link from "next/link";
import { onAuthStateChanged, User } from "firebase/auth";
import { differenceInDays, format, parse } from "date-fns";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";

import { PageHeader } from "@/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { db, auth } from "@/lib/firebase";
import type { Teacher, SalaryGrade } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { AddTeacherDialog } from "@/components/teachers/add-teacher-dialog";
import { MoreHorizontal, Download } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EditTeacherDialog } from "@/components/teachers/edit-teacher-dialog";
import { DeleteTeacherDialog } from "@/components/teachers/delete-teacher-dialog";
import { capitalizeWords, cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";


export default function TeachersPage() {
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [salaryGrades, setSalaryGrades] = useState<SalaryGrade[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const { t } = useTranslation();
    const router = useRouter();

    const fetchData = async () => {
        // We keep isLoading true until we are sure we can fetch data
        try {
            const [teachersSnapshot, gradesSnapshot] = await Promise.all([
                getDocs(collection(db, "teachers")),
                getDocs(collection(db, "salaryGrades"))
            ]);
            
            const teachersData = teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
            const gradesData = gradesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));

            setTeachers(teachersData);
            setSalaryGrades(gradesData);
        } catch (error) {
            console.error("Error fetching data: ", error);
            // Optionally, show a toast notification for the error
        } finally {
            setIsLoading(false);
        }
    };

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
    }, [router]);

    const getGradeName = (gradeId: string) => {
        const grade = salaryGrades.find(g => g.id === gradeId);
        return grade ? capitalizeWords(grade.name) : 'N/A';
    }

    const renderSubjects = (subjects: string[]) => {
      if (!subjects || subjects.length === 0) return 'N/A';
      const firstSubject = capitalizeWords(subjects[0]);
      const remainingCount = subjects.length - 1;

      return (
        <div className="flex items-center gap-1">
          <span>{firstSubject}</span>
          {remainingCount > 0 && <Badge variant="secondary">+{remainingCount} more</Badge>}
        </div>
      );
    }
    
    const getStatusBadge = (status: Teacher['status']) => {
        switch(status) {
            case 'active': return <Badge variant="default" className="bg-green-500 hover:bg-green-600">Faol</Badge>
            case 'inactive': return <Badge variant="destructive">Faol emas</Badge>
        }
    }
    
    const handleExportLogins = () => {
        const dataToExport = teachers.map(teacher => {
            let password = "N/A";
            try {
                // DoB is in "yyyy-MM-dd" format
                const dobAsDate = parse(teacher.dateOfBirth, 'yyyy-MM-dd', new Date());
                password = format(dobAsDate, 'ddMMyyyy');
            } catch (e) {
                console.error(`Could not parse date for ${teacher.firstName}`, e);
            }
            
            return {
                'Ism Familiya': `${teacher.firstName} ${teacher.lastName}`,
                'Email (Login)': teacher.email,
                'Parol': password,
            };
        });

        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "O'qituvchi loginlari");
        
        worksheet['!cols'] = [
            { wch: 30 },
            { wch: 30 },
            { wch: 15 },
        ];

        XLSX.writeFile(workbook, `O'qituvchi_loginlari.xlsx`);
    };


  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('teachers_title')}>
        <div className="flex gap-2">
            <Button variant="outline" onClick={handleExportLogins}>
                <Download className="mr-2 h-4 w-4" />
                Loginlarni export qilish
            </Button>
            <AddTeacherDialog salaryGrades={salaryGrades} onTeacherAdded={fetchData} />
        </div>
      </PageHeader>
      
      <Card>
        <CardHeader>
            <CardTitle>{t('all_teachers_title')}</CardTitle>
            <CardDescription>{t('all_teachers_description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>{t('table_header_name')}</TableHead>
                        <TableHead>{t('table_header_subject')}</TableHead>
                        <TableHead>{t('table_header_department')}</TableHead>
                        <TableHead>{t('table_header_salary_grade')}</TableHead>
                        <TableHead>{t('table_header_hire_date')}</TableHead>
                        <TableHead>Holati</TableHead>
                        <TableHead>
                            <span className="sr-only">{t('table_header_actions')}</span>
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {isLoading ? (
                         Array.from({ length: 5 }).map((_, index) => (
                            <TableRow key={index}>
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <Skeleton className="h-10 w-10 rounded-full" />
                                        <div className="space-y-1">
                                            <Skeleton className="h-4 w-[150px]" />
                                            <Skeleton className="h-3 w-[100px]" />
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell><Skeleton className="h-4 w-[100px]" /></TableCell>
                                <TableCell><Skeleton className="h-6 w-[100px] rounded-full" /></TableCell>
                                <TableCell><Skeleton className="h-4 w-[80px]" /></TableCell>
                                <TableCell><Skeleton className="h-4 w-[80px]" /></TableCell>
                                <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                                <TableCell>
                                    <Skeleton className="h-8 w-8" />
                                </TableCell>
                            </TableRow>
                        ))
                    ) : (
                        teachers.map((teacher) => {
                            const isNew = differenceInDays(new Date(), new Date(teacher.hireDate)) <= 10;
                            const isInactive = teacher.status === 'inactive';

                            return (
                            <TableRow 
                                key={teacher.id}
                                className={cn(
                                    isNew && 'bg-green-100/50 hover:bg-green-100/70 dark:bg-green-900/20 dark:hover:bg-green-900/30',
                                    isInactive && 'bg-red-100/50 hover:bg-red-100/70 dark:bg-red-900/20 dark:hover:bg-red-900/30 opacity-60'
                                )}
                            >
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <Avatar>
                                            <AvatarImage src={teacher.avatarUrl} alt={teacher.firstName} />
                                            <AvatarFallback>
                                                {capitalizeWords(teacher.firstName)?.charAt(0)}{capitalizeWords(teacher.lastName)?.charAt(0)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="font-medium">{capitalizeWords(`${teacher.firstName} ${teacher.lastName}`)}</div>
                                    </div>
                                </TableCell>
                                <TableCell>{renderSubjects(teacher.subjects)}</TableCell>
                                <TableCell>
                                    <Badge variant="outline">{capitalizeWords(teacher.department)}</Badge>
                                </TableCell>
                                <TableCell>{getGradeName(teacher.salaryGradeId)}</TableCell>
                                <TableCell>{new Date(teacher.hireDate).toLocaleDateString()}</TableCell>
                                <TableCell>{getStatusBadge(teacher.status)}</TableCell>
                                <TableCell>
                                    <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button aria-haspopup="true" size="icon" variant="ghost" disabled={isInactive}>
                                        <MoreHorizontal className="h-4 w-4" />
                                        <span className="sr-only">Toggle menu</span>
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuLabel>{t('dropdown_actions_label')}</DropdownMenuLabel>
                                        <DropdownMenuItem asChild>
                                          <Link href={`/teachers/${teacher.id}`}>{t('dropdown_view_profile')}</Link>
                                        </DropdownMenuItem>
                                        <EditTeacherDialog teacher={teacher} salaryGrades={salaryGrades} onTeacherUpdated={fetchData}>
                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>{t('dropdown_edit')}</DropdownMenuItem>
                                        </EditTeacherDialog>
                                        <DropdownMenuSeparator />
                                        <DeleteTeacherDialog teacherId={teacher.id} teacherName={`${teacher.firstName} ${teacher.lastName}`} onTeacherDeleted={fetchData}>
                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">{t('dropdown_delete')}</DropdownMenuItem>
                                        </DeleteTeacherDialog>
                                    </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        )})
                    )}
                </TableBody>
            </Table>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}

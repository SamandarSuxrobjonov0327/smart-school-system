
"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import Link from "next/link";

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
import { db } from "@/lib/firebase";
import { mockSalaryGrades } from "@/lib/mock-data";
import type { Teacher } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { AddTeacherDialog } from "@/components/teachers/add-teacher-dialog";
import { MoreHorizontal } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EditTeacherDialog } from "@/components/teachers/edit-teacher-dialog";
import { DeleteTeacherDialog } from "@/components/teachers/delete-teacher-dialog";


export default function TeachersPage() {
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchTeachers = async () => {
        setIsLoading(true);
        try {
            const querySnapshot = await getDocs(collection(db, "teachers"));
            const teachersData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
            setTeachers(teachersData);
        } catch (error) {
            console.error("Error fetching teachers: ", error);
            // Optionally, show a toast notification for the error
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchTeachers();
    }, []);

    const getGradeName = (gradeId: string) => {
        return mockSalaryGrades.find(g => g.id === gradeId)?.name || 'N/A';
    }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Teachers">
        <AddTeacherDialog onTeacherAdded={fetchTeachers} />
      </PageHeader>
      
      <Card>
        <CardHeader>
            <CardTitle>All Teachers</CardTitle>
            <CardDescription>A list of all teachers in Zukko private school.</CardDescription>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Salary Grade</TableHead>
                        <TableHead>Hire Date</TableHead>
                        <TableHead>
                            <span className="sr-only">Actions</span>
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
                                <TableCell>
                                    <Skeleton className="h-8 w-8" />
                                </TableCell>
                            </TableRow>
                        ))
                    ) : (
                        teachers.map((teacher) => (
                            <TableRow key={teacher.id}>
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <Avatar>
                                            <AvatarImage src={teacher.avatarUrl} alt={teacher.firstName} />
                                            <AvatarFallback>
                                                {teacher.firstName?.charAt(0)}{teacher.lastName?.charAt(0)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="font-medium">{teacher.firstName} {teacher.lastName}</div>
                                    </div>
                                </TableCell>
                                <TableCell>{teacher.subject}</TableCell>
                                <TableCell>
                                    <Badge variant="outline">{teacher.department}</Badge>
                                </TableCell>
                                <TableCell>{getGradeName(teacher.salaryGradeId)}</TableCell>
                                <TableCell>{new Date(teacher.hireDate).toLocaleDateString()}</TableCell>
                                <TableCell>
                                    <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button aria-haspopup="true" size="icon" variant="ghost">
                                        <MoreHorizontal className="h-4 w-4" />
                                        <span className="sr-only">Toggle menu</span>
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                        <DropdownMenuItem asChild>
                                          <Link href={`/teachers/${teacher.id}`}>View Profile</Link>
                                        </DropdownMenuItem>
                                        <EditTeacherDialog teacher={teacher} onTeacherUpdated={fetchTeachers}>
                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>Edit</DropdownMenuItem>
                                        </EditTeacherDialog>
                                        <DropdownMenuSeparator />
                                        <DeleteTeacherDialog teacherId={teacher.id} teacherName={`${teacher.firstName} ${teacher.lastName}`} onTeacherDeleted={fetchTeachers}>
                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">Delete</DropdownMenuItem>
                                        </DeleteTeacherDialog>
                                    </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        ))
                    )}
                </TableBody>
            </Table>
        </CardContent>
      </Card>
    </div>
  );
}

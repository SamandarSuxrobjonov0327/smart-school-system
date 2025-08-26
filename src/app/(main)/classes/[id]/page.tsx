
"use client";

import { useEffect, useState, useCallback } from "react";
import { doc, getDoc, collection, query, where, getDocs, orderBy } from "firebase/firestore";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MoreHorizontal, User, Download, FilePenLine } from "lucide-react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import * as XLSX from "xlsx";
import { differenceInDays } from "date-fns";

import { db, auth } from "@/lib/firebase";
import type { Class, Student, Teacher } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ViewStudentDialog } from "@/components/students/view-student-dialog";
import { EditStudentDialog } from "@/components/students/edit-student-dialog";
import { DeleteStudentDialog } from "@/components/students/delete-student-dialog";
import { TransferStudentDialog } from "@/components/students/transfer-student-dialog";
import { AddFromWaitingListDialog } from "@/components/students/add-from-waiting-list-dialog";
import { capitalizeWords, cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { EditStudentFeeDialog } from "@/components/students/edit-student-fee-dialog";

export default function ClassDetailsPage() {
    const { id: classId } = useParams();
    const [classData, setClassData] = useState<Class | null>(null);
    const [allClasses, setAllClasses] = useState<Class[]>([]);
    const [teacher, setTeacher] = useState<Teacher | null>(null);
    const [students, setStudents] = useState<Student[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [userRole, setUserRole] = useState<'admin' | 'other' | null>(null);
    const { t } = useTranslation();

    const fetchData = useCallback(async (currentUser: FirebaseUser | null) => {
        if (!currentUser || typeof classId !== 'string') return;
        
        try {
            // Fetch user role
            if (currentUser.email === 'samandarsuhrobjonov@gmail.com') {
                setUserRole('admin');
            } else {
                const idTokenResult = await currentUser.getIdTokenResult();
                setUserRole(idTokenResult.claims.admin ? 'admin' : 'other');
            }

            const classDocRef = doc(db, "classes", classId);
            const [classDocSnap, allClassesSnapshot] = await Promise.all([
                getDoc(classDocRef),
                getDocs(query(collection(db, "classes"), orderBy("name")))
            ]);

            if (!classDocSnap.exists()) {
                notFound();
                return;
            }
            const currentClassData = classDocSnap.data();
            const currentClass = { id: classDocSnap.id, ...currentClassData, name: capitalizeWords(currentClassData.name) } as Class;
            setClassData(currentClass);
            setAllClasses(allClassesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));


            if (currentClass.teacherId) {
                const teacherDocRef = doc(db, "teachers", currentClass.teacherId);
                const teacherDocSnap = await getDoc(teacherDocRef);
                if (teacherDocSnap.exists()) {
                    setTeacher({ id: teacherDocSnap.id, ...teacherDocSnap.data() } as Teacher);
                }
            }

            const studentsQuery = query(collection(db, "students"), where("classId", "==", classId));
            const studentsSnapshot = await getDocs(studentsQuery);
            const studentsData = studentsSnapshot.docs.map(doc => {
                const data = doc.data();
                return { 
                    id: doc.id, 
                    ...data, 
                    firstName: capitalizeWords(data.firstName), 
                    lastName: capitalizeWords(data.lastName),
                    // Ensure all fields for EditStudentFeeDialog are present with defaults
                    baseFee: data.baseFee ?? 0,
                    monthlyFee: data.monthlyFee ?? 0,
                    hasDormitory: data.hasDormitory ?? false,
                    dormitoryFee: data.dormitoryFee ?? 0,
                    discountType: data.discountType ?? null,
                    discountValue: data.discountValue ?? 0,
                } as Student
            }).sort((a, b) => a.firstName.localeCompare(b.firstName));
            setStudents(studentsData);

        } catch (error) {
            console.error("Error fetching class details:", error);
        } finally {
            setIsLoading(false);
        }
    }, [classId]);
    
    const handleExport = () => {
        if (!classData) return;

        const dataToExport = students.map((student, index) => ({
            '#': index + 1,
            'Ism': student.firstName,
            'Familiya': student.lastName,
            "Tug'ilgan sana": student.dateOfBirth,
            "Otasining ismi": student.fatherName,
            "Onasining ismi": student.motherName,
            "Telefon raqamlari": student.phoneNumbers.join(', '),
            "Manzil": student.address || '-',
        }));

        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "O'quvchilar");
        
        const cols = Object.keys(dataToExport[0] || {}).map(key => ({
             wch: Math.max(20, ...dataToExport.map(row => (row[key as keyof typeof row] || '').toString().length))
        }));
        worksheet['!cols'] = cols;


        XLSX.writeFile(workbook, `Sinf_${classData.name}_oquvchilari.xlsx`);
    };

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                fetchData(user);
            } else {
                setIsLoading(false);
            }
        });
        return () => unsubscribe();
    }, [fetchData]);


    if (isLoading) {
        return (
            <div className="flex flex-col gap-8">
                <PageHeader title={<Skeleton className="h-8 w-48" />}>
                     <Skeleton className="h-10 w-24" />
                </PageHeader>
                 <Card>
                    <CardHeader>
                        <div className="flex justify-between items-center">
                            <div>
                                <CardTitle><Skeleton className="h-6 w-32 mb-2" /></CardTitle>
                                <div className="text-sm text-muted-foreground"><Skeleton className="h-4 w-40" /></div>
                            </div>
                           <Skeleton className="h-10 w-36" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t('table_header_name')}</TableHead>
                                    <TableHead><span className="sr-only">{t('table_header_actions')}</span></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <TableRow key={i}>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <Skeleton className="h-10 w-10 rounded-full" />
                                                <Skeleton className="h-5 w-40" />
                                            </div>
                                        </TableCell>
                                        <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        )
    }

    if (!classData) return null;

    const pageTitle = t('class_details_title').replace('{className}', classData.name);
    const listDescription = t('student_list_description')
                                .replace('{teacherName}', teacher ? capitalizeWords(`${teacher.firstName} ${teacher.lastName}`) : 'N/A')
                                .replace('{studentCount}', students.length.toString());


    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={pageTitle}>
                <div className="flex items-center gap-2">
                    <Button onClick={handleExport} variant="outline">
                        <Download className="mr-2 h-4 w-4" />
                        Excel'ga yuklash
                    </Button>
                    <Button asChild variant="outline">
                        <Link href="/classes">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            {t('back_to_classes_button')}
                        </Link>
                    </Button>
                </div>
            </PageHeader>

            <Card>
                <CardHeader>
                     <div className="flex justify-between items-center">
                        <div>
                            <CardTitle>{t('student_list_title')}</CardTitle>
                            <CardDescription>
                                {listDescription}
                            </CardDescription>
                        </div>
                        {userRole === 'admin' && (
                            <AddFromWaitingListDialog classId={classData.id} onStudentAdded={() => fetchData(auth.currentUser)} />
                        )}
                     </div>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('table_header_name')}</TableHead>
                                <TableHead>
                                    <span className="sr-only">{t('table_header_actions')}</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {students.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={2} className="h-24 text-center">
                                        {t('no_students_found')}
                                    </TableCell>
                                </TableRow>
                            ) : students.map((student) => {
                                const isNew = differenceInDays(new Date(), new Date(student.admissionDate)) <= 10;
                                const isInactive = student.status === 'inactive';
                                
                                return (
                                <TableRow 
                                    key={student.id} 
                                    className={cn(
                                        isNew && 'bg-green-100/50 hover:bg-green-100/70 dark:bg-green-900/20 dark:hover:bg-green-900/30',
                                        isInactive && 'bg-red-100/50 hover:bg-red-100/70 dark:bg-red-900/20 dark:hover:bg-red-900/30 opacity-60'
                                    )}
                                >
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <Avatar>
                                                <AvatarImage src={student.avatarUrl} alt={student.firstName} />
                                                <AvatarFallback>
                                                    {student.firstName?.charAt(0)}{student.lastName?.charAt(0)}
                                                </AvatarFallback>
                                            </Avatar>
                                            <span className="font-medium">{student.firstName} {student.lastName}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button size="icon" variant="ghost" disabled={isInactive}>
                                                <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent>
                                                <ViewStudentDialog student={student}>
                                                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>{t('dropdown_view')}</DropdownMenuItem>
                                                </ViewStudentDialog>

                                                {userRole === 'admin' && (
                                                    <>
                                                        <EditStudentDialog student={student} classes={allClasses} onStudentUpdated={() => fetchData(auth.currentUser)}>
                                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>{t('dropdown_edit')}</DropdownMenuItem>
                                                        </EditStudentDialog>
                                                        <TransferStudentDialog student={student} classes={allClasses} onStudentTransferred={() => fetchData(auth.currentUser)}>
                                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>Boshqa sinfga o'tkazish</DropdownMenuItem>
                                                        </TransferStudentDialog>
                                                        <DropdownMenuSeparator />
                                                        <EditStudentFeeDialog student={student} onStudentUpdated={() => fetchData(auth.currentUser)}>
                                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                                                                <FilePenLine className="mr-2 h-4 w-4" />
                                                                To'lovni tahrirlash
                                                            </DropdownMenuItem>
                                                        </EditStudentFeeDialog>
                                                        <DropdownMenuSeparator />
                                                        <DeleteStudentDialog studentId={student.id} studentName={`${student.firstName} ${student.lastName}`} onStudentDeleted={() => fetchData(auth.currentUser)}>
                                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">{t('dropdown_delete')}</DropdownMenuItem>
                                                        </DeleteStudentDialog>
                                                    </>
                                                )}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            )})}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}


"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MoreHorizontal, User, FilePenLine } from "lucide-react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";

import { db, auth } from "@/lib/firebase";
import type { Class, Student, Teacher, SalaryGrade } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { capitalizeWords } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MakePaymentDialog } from "@/components/payments/make-payment-dialog";
import { PaymentHistoryDialog } from "@/components/payments/payment-history-dialog";
import { EditStudentFeeDialog } from "@/components/students/edit-student-fee-dialog";

type StudentPaymentDetails = Student & {
    paidAmount: number;
    remaining: number;
    status: 'paid' | 'unpaid' | 'partial';
    className?: string;
};


export default function ClassPaymentsPage() {
    const { id: classId } = useParams();
    const [classData, setClassData] = useState<Class | null>(null);
    const [students, setStudents] = useState<StudentPaymentDetails[]>([]);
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
            const classDocSnap = await getDoc(classDocRef);
            if (!classDocSnap.exists()) {
                notFound();
                return;
            }
            const currentClassData = { id: classDocSnap.id, ...classDocSnap.data() } as Class;
            setClassData(currentClassData);

            const studentsSnap = await getDocs(query(collection(db, "students"), where("classId", "==", classId)));
            
            const studentsData: StudentPaymentDetails[] = studentsSnap.docs.map(doc => {
                const student = { id: doc.id, ...doc.data() } as Student;
                const monthlyRate = student.monthlyFee || 0;
                const paidAmount = student.balance || 0; 
                const remaining = monthlyRate - paidAmount;
                const status: StudentPaymentDetails['status'] = paidAmount >= monthlyRate ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';

                return {
                    ...student,
                    // Ensure all fields for EditStudentFeeDialog are present with defaults
                    baseFee: student.baseFee ?? student.monthlyFee ?? 0,
                    hasDormitory: student.hasDormitory ?? false,
                    dormitoryFee: student.dormitoryFee ?? 0,
                    discountType: student.discountType ?? null,
                    discountValue: student.discountValue ?? 0,
                    monthlyFee: monthlyRate,
                    // Payment details fields
                    paidAmount,
                    remaining,
                    status,
                    className: currentClassData.name,
                };
            }).sort((a, b) => a.lastName.localeCompare(b.lastName));

            setStudents(studentsData);

        } catch (error) {
            console.error("Error fetching class payment details:", error);
        } finally {
            setIsLoading(false);
        }
    }, [classId]);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                fetchData(user);
            } else {
                setIsLoading(false);
                setUserRole(null);
            }
        });

        return () => unsubscribe();
    }, [fetchData]);
    
    
    const getStatusBadge = (status: StudentPaymentDetails['status']) => {
        switch(status) {
            case 'paid': return <Badge variant="default" className="bg-green-500 hover:bg-green-600">{t('payment_status_paid')}</Badge>
            case 'partial': return <Badge variant="secondary">{t('payment_status_partial')}</Badge>
            case 'unpaid': return <Badge variant="destructive">{t('payment_status_unpaid')}</Badge>
        }
    }


    if (isLoading) {
        return (
             <div className="flex flex-col gap-8">
                <PageHeader title={<Skeleton className="h-8 w-48" />} />
                <Card>
                    <CardHeader>
                        <Skeleton className="h-6 w-32 mb-2" />
                        <Skeleton className="h-4 w-40" />
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead><Skeleton className="h-5 w-32" /></TableHead>
                                    <TableHead><Skeleton className="h-5 w-24" /></TableHead>
                                    <TableHead><Skeleton className="h-5 w-28" /></TableHead>
                                    <TableHead><Skeleton className="h-5 w-28" /></TableHead>
                                    <TableHead><Skeleton className="h-5 w-28" /></TableHead>
                                    <TableHead><Skeleton className="h-5 w-16" /></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <TableRow key={i}>
                                        <TableCell><Skeleton className="h-8 w-40" /></TableCell>
                                        <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                                        <TableCell><Skeleton className="h-6 w-24" /></TableCell>
                                        <TableCell><Skeleton className="h-6 w-24" /></TableCell>
                                        <TableCell><Skeleton className="h-6 w-24" /></TableCell>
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

    const pageTitle = t('payment_details_title').replace('{className}', capitalizeWords(classData.name));
    
    return (
        <div className="flex flex-col gap-8">
             <PageHeader title={pageTitle}>
                 <Button asChild variant="outline">
                    <Link href="/payments">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        {t('back_to_payments_button')}
                    </Link>
                </Button>
            </PageHeader>
            <Card>
                <CardHeader>
                    <CardTitle>{t('monthly_fee_overview_title')}</CardTitle>
                    <CardDescription>{t('monthly_fee_overview_description').replace('{month}', new Date().toLocaleString(t('locale_code') as any, { month: 'long' }))}</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('table_header_student')}</TableHead>
                                <TableHead>{t('table_header_status')}</TableHead>
                                <TableHead className="text-right">{t('table_header_monthly_fee')}</TableHead>
                                <TableHead className="text-right">{t('table_header_paid_amount')}</TableHead>
                                <TableHead className="text-right">{t('table_header_remaining_debt')}</TableHead>
                                <TableHead><span className="sr-only">{t('table_header_actions')}</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                             {students.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="h-24 text-center">
                                        {t('no_students_found')}
                                    </TableCell>
                                </TableRow>
                            ) : students.map((student) => (
                                <TableRow key={student.id}>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <Avatar>
                                                <AvatarImage src={student.avatarUrl} alt={student.firstName} />
                                                <AvatarFallback>
                                                    {student.firstName?.charAt(0)}{student.lastName?.charAt(0)}
                                                </AvatarFallback>
                                            </Avatar>
                                            <span className="font-medium">{capitalizeWords(student.firstName)} {capitalizeWords(student.lastName)}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>{getStatusBadge(student.status)}</TableCell>
                                    <TableCell className="text-right">{(student.monthlyFee ?? 0).toLocaleString('uz-UZ')} so'm</TableCell>
                                    <TableCell className="text-right text-green-600">{student.paidAmount.toLocaleString('uz-UZ')} so'm</TableCell>
                                    <TableCell className="text-right font-semibold text-destructive">{student.remaining.toLocaleString('uz-UZ')} so'm</TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button size="icon" variant="ghost">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent>
                                                <MakePaymentDialog student={student} onPaymentMade={() => fetchData(auth.currentUser)}>
                                                   <DropdownMenuItem onSelect={(e) => e.preventDefault()}>{t('make_payment_button')}</DropdownMenuItem>
                                                </MakePaymentDialog>
                                                <PaymentHistoryDialog studentId={student.id} studentName={`${student.firstName} ${student.lastName}`}>
                                                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>{t('payment_history_button')}</DropdownMenuItem>
                                                </PaymentHistoryDialog>
                                                {userRole === 'admin' && (
                                                    <>
                                                        <DropdownMenuSeparator />
                                                        <EditStudentFeeDialog student={student} onStudentUpdated={() => fetchData(auth.currentUser)}>
                                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                                                                <FilePenLine className="mr-2 h-4 w-4" />
                                                                To'lovni tahrirlash
                                                            </DropdownMenuItem>
                                                        </EditStudentFeeDialog>
                                                    </>
                                                )}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    )
}

    
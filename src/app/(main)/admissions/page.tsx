
"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, getDocs, query, where, orderBy } from "firebase/firestore";
import { onAuthStateChanged, User } from "firebase/auth";
import { MoreHorizontal, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";

import { db, auth } from "@/lib/firebase";
import type { Class, Student } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";
import { AddStudentDialog } from "@/components/students/add-student-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { TransferFromWaitingListDialog } from "@/components/students/transfer-from-waiting-list-dialog";
import { capitalizeWords } from "@/lib/utils";
import { ViewStudentDialog } from "@/components/students/view-student-dialog";
import { DeleteStudentDialog } from "@/components/students/delete-student-dialog";
import { EditStudentFeeDialog } from "@/components/students/edit-student-fee-dialog";

export default function AdmissionsPage() {
  const [waitingList, setWaitingList] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [studentForFeeEdit, setStudentForFeeEdit] = useState<Student | null>(null);
  const [isFeeDialogOpen, setIsFeeDialogOpen] = useState(false);
  const { t } = useTranslation();
  const router = useRouter();

  const fetchData = useCallback(async () => {
    // No flicker on refetch
    // setIsLoading(true); 
    try {
      const [waitingListSnapshot, classesSnapshot] = await Promise.all([
        getDocs(query(collection(db, "students"), where("classId", "==", "waiting_list"))),
        getDocs(query(collection(db, "classes"), orderBy("name")))
      ]);

      const waitingData = waitingListSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student))
        .sort((a, b) => a.lastName.localeCompare(b.lastName));
      
      const classesData = classesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class));

      setWaitingList(waitingData);
      setClasses(classesData);
    } catch (error) {
      console.error("Error fetching admissions data:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user: User | null) => {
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
  }, [fetchData, router]);

  const handleStudentTransferred = (student: Student) => {
    fetchData(); // Refetch the waiting list
    setStudentForFeeEdit(student);
    setIsFeeDialogOpen(true);
  };
  
  const handleFeeDialogClose = () => {
    setIsFeeDialogOpen(false);
    setStudentForFeeEdit(null);
    fetchData(); // Refetch data in case fees were updated
  }


  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Qabulxona">
        <AddStudentDialog classes={classes} onStudentAdded={fetchData} />
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>Kutish Zali</CardTitle>
          <CardDescription>
            Ushbu ro'yxatdagi o'quvchilar hali sinflarga taqsimlanmagan. Ularni mos sinfga o'tkazishingiz mumkin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ism Familiya</TableHead>
                <TableHead>Tug'ilgan sana</TableHead>
                <TableHead>Otasining ismi</TableHead>
                <TableHead><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-8 w-48" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                  </TableRow>
                ))
              ) : waitingList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    Kutish zalida o'quvchilar yo'q.
                  </TableCell>
                </TableRow>
              ) : (
                waitingList.map((student) => (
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
                    <TableCell>{student.dateOfBirth}</TableCell>
                    <TableCell>{capitalizeWords(student.fatherName)}</TableCell>
                    <TableCell className="text-right">
                       <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                              <Button size="icon" variant="ghost">
                              <MoreHorizontal className="h-4 w-4" />
                              </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                              <ViewStudentDialog student={student}>
                                <DropdownMenuItem onSelect={(e) => e.preventDefault()}>Ma'lumotlarni ko'rish</DropdownMenuItem>
                              </ViewStudentDialog>
                              <TransferFromWaitingListDialog student={student} classes={classes} onStudentTransferred={handleStudentTransferred}>
                                <DropdownMenuItem onSelect={(e) => e.preventDefault()}>Sinfga o'tkazish</DropdownMenuItem>
                              </TransferFromWaitingListDialog>
                              <DropdownMenuSeparator />
                              <DeleteStudentDialog studentId={student.id} studentName={`${student.firstName} ${student.lastName}`} onStudentDeleted={fetchData}>
                                <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">{t('dropdown_delete')}</DropdownMenuItem>
                              </DeleteStudentDialog>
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
      
      {studentForFeeEdit && (
         <Dialog open={isFeeDialogOpen} onOpenChange={setIsFeeDialogOpen}>
            <EditStudentFeeDialog student={studentForFeeEdit} onStudentUpdated={handleFeeDialogClose} onOpenChange={setIsFeeDialogOpen}>
              {/* This is a controlled dialog, so the trigger is not rendered, but the child is required */}
              <div />
            </EditStudentFeeDialog>
         </Dialog>
      )}
    </div>
  );
}


"use client";

import { useEffect, useState, useMemo } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { Search, User } from "lucide-react";

import { db, auth } from "@/lib/firebase";
import type { Student, Class } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { capitalizeWords } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";

export default function PaymentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const { t } = useTranslation();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        fetchData();
      } else {
        setIsLoading(false);
      }
    });

    const fetchData = async () => {
      try {
        const [studentsSnapshot, classesSnapshot] = await Promise.all([
          getDocs(query(collection(db, "students"), orderBy("lastName"))),
          getDocs(query(collection(db, "classes"), orderBy("name"))),
        ]);

        const studentsData = studentsSnapshot.docs.map(doc => {
            const data = doc.data();
            // Mock balance for now
            const balance = Math.floor(Math.random() * 2000000) - 500000;
            return { id: doc.id, ...data, balance } as Student
        });

        setStudents(studentsData);
        setClasses(classesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    return () => unsubscribe();
  }, []);

  const getClassName = (classId: string) => {
    const studentClass = classes.find(c => c.id === classId);
    return studentClass ? capitalizeWords(studentClass.name) : "N/A";
  };
  
  const filteredAndSortedStudents = useMemo(() => {
    const filtered = students.filter(student =>
      `${student.firstName} ${student.lastName}`.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    return filtered.sort((a, b) => {
        const classNameA = getClassName(a.classId);
        const classNameB = getClassName(b.classId);
        if(classNameA < classNameB) return -1;
        if(classNameA > classNameB) return 1;
        return a.lastName.localeCompare(b.lastName);
    });

  }, [students, searchTerm, classes]);


  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t('payments_title')} />
      <Card>
        <CardHeader>
          <CardTitle>{t('student_balances_title')}</CardTitle>
          <CardDescription>{t('student_balances_description')}</CardDescription>
        </CardHeader>
        <CardContent>
            <div className="mb-6">
                <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input 
                        type="search"
                        placeholder={t('search_student_placeholder')}
                        className="pl-8 w-full md:w-1/3"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('table_header_name')}</TableHead>
                <TableHead>{t('table_header_class')}</TableHead>
                <TableHead className="text-right">{t('table_header_balance')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-10 w-10 rounded-full" />
                        <div className="space-y-1">
                          <Skeleton className="h-4 w-[150px]" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-5 w-24 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : filteredAndSortedStudents.length === 0 ? (
                <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center">
                        {t('no_students_found')}
                    </TableCell>
                </TableRow>
              ) : (
                filteredAndSortedStudents.map(student => (
                  <TableRow key={student.id}>
                    <TableCell>
                        <div className="flex items-center gap-3">
                            <Avatar>
                                <AvatarImage src={student.avatarUrl} alt={student.firstName} />
                                <AvatarFallback>
                                    {student.firstName?.charAt(0)}{student.lastName?.charAt(0)}
                                </AvatarFallback>
                            </Avatar>
                            <span className="font-medium">{capitalizeWords(`${student.firstName} ${student.lastName}`)}</span>
                        </div>
                    </TableCell>
                    <TableCell>{getClassName(student.classId)}</TableCell>
                    <TableCell className={`text-right font-semibold ${student.balance && student.balance < 0 ? 'text-destructive' : 'text-green-600'}`}>
                      {(student.balance || 0).toLocaleString('uz-UZ')} so'm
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

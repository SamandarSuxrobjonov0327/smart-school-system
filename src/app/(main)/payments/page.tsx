
"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { Users, Banknote, Landmark, Wallet, Download } from "lucide-react";
import Link from 'next/link';

import { db, auth } from "@/lib/firebase";
import type { Student, Class, Teacher, SalaryGrade } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/dashboard/stat-card";
import { capitalizeWords } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";

type ClassPaymentSummary = {
  classId: string;
  className: string;
  studentCount: number;
  expectedTotal: number;
  collectedTotal: number;
  remainingTotal: number;
};

export default function PaymentsPage() {
  const [summaries, setSummaries] = useState<ClassPaymentSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { t } = useTranslation();

  const fetchData = useCallback(async () => {
      setIsLoading(true);
      try {
        const [studentsSnap, classesSnap, teachersSnap, gradesSnap] = await Promise.all([
          getDocs(collection(db, "students")),
          getDocs(query(collection(db, "classes"), orderBy("name"))),
          getDocs(collection(db, "teachers")),
          getDocs(collection(db, "salaryGrades"))
        ]);

        const students = studentsSnap.docs.map(doc => doc.data() as Student);
        const classes = classesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class));
        const teachers = teachersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
        const salaryGrades = gradesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));

        const classSummaries = classes.map(c => {
          const classStudents = students.filter(s => s.classId === c.id);
          const studentCount = classStudents.length;
          
          const classTeacher = teachers.find(t => t.id === c.teacherId);
          const salaryGrade = classTeacher ? salaryGrades.find(sg => sg.id === classTeacher.salaryGradeId) : null;
          const monthlyRatePerStudent = salaryGrade?.rate || 0;

          const expectedTotal = studentCount * monthlyRatePerStudent;
          
          // Calculate collected total based on student balances
          const collectedTotal = classStudents.reduce((sum, student) => sum + (student.balance || 0), 0);
          const remainingTotal = expectedTotal - collectedTotal;

          return {
            classId: c.id,
            className: capitalizeWords(c.name),
            studentCount,
            expectedTotal,
            collectedTotal,
            remainingTotal,
          };
        });

        setSummaries(classSummaries);

      } catch (error) {
        console.error("Error fetching payment data:", error);
      } finally {
        setIsLoading(false);
      }
    }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        fetchData();
      } else {
        setIsLoading(false);
      }
    });
    return () => unsubscribe();
  }, [fetchData]);

  const overallSummary = useMemo(() => {
    return summaries.reduce((acc, current) => {
      acc.totalExpected += current.expectedTotal;
      acc.totalCollected += current.collectedTotal;
      acc.totalRemaining += current.remainingTotal;
      return acc;
    }, {
      totalExpected: 0,
      totalCollected: 0,
      totalRemaining: 0,
    });
  }, [summaries]);

  return (
    <div className="flex flex-col gap-8">
       <PageHeader title={t('payments_title')}>
        <div className="flex items-center gap-4">
            <div className="hidden md:grid gap-4 grid-cols-3 border-l pl-4 ml-4">
                <StatCard 
                    title={t('payments_expected')} 
                    value={isLoading ? <Skeleton className="h-6 w-24"/> : `${overallSummary.totalExpected.toLocaleString('uz-UZ')} so'm`} 
                    icon={Landmark}
                    headerTitleSize="text-xs"
                    valueSize="text-lg"
                />
                <StatCard 
                    title={t('payments_collected')}
                    value={isLoading ? <Skeleton className="h-6 w-24"/> : `${overallSummary.totalCollected.toLocaleString('uz-UZ')} so'm`}
                    icon={Banknote}
                    headerTitleSize="text-xs"
                    valueSize="text-lg"
                />
                 <StatCard 
                    title={t('payments_remaining')}
                    value={isLoading ? <Skeleton className="h-6 w-24"/> : `${overallSummary.totalRemaining.toLocaleString('uz-UZ')} so'm`}
                    icon={Wallet}
                    headerTitleSize="text-xs"
                    valueSize="text-lg"
                />
            </div>
            <Button variant="outline">
                <Download className="mr-2 h-4 w-4"/>
                Hisobot
            </Button>
        </div>
      </PageHeader>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-7 w-2/4" />
                <Skeleton className="h-4 w-1/3" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-5 w-3/4" />
              </CardContent>
              <CardFooter>
                  <Skeleton className="h-10 w-full" />
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {summaries.map(summary => (
            <Card key={summary.classId}>
              <CardHeader>
                <CardTitle className="font-headline">{summary.className}</CardTitle>
                <CardDescription className="flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    {summary.studentCount} {t('students_count')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                    <span className="flex items-center gap-2 text-muted-foreground"><Landmark className="w-4 h-4" />{t('payments_expected')}</span>
                    <span className="font-semibold">{summary.expectedTotal.toLocaleString('uz-UZ')} so'm</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                    <span className="flex items-center gap-2 text-green-600"><Banknote className="w-4 h-4" />{t('payments_collected')}</span>
                    <span className="font-semibold text-green-600">{summary.collectedTotal.toLocaleString('uz-UZ')} so'm</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                    <span className="flex items-center gap-2 text-destructive"><Wallet className="w-4 h-4" />{t('payments_remaining')}</span>
                    <span className="font-semibold text-destructive">{summary.remainingTotal.toLocaleString('uz-UZ')} so'm</span>
                </div>
              </CardContent>
              <CardFooter>
                <Button asChild className="w-full">
                  <Link href={`/payments/${summary.classId}`}>{t('view_details_button')}</Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

    

"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";

import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import { ArrowUpRight, ArrowDownLeft, Wallet, Bot, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { db, auth } from "@/lib/firebase";
import { Skeleton } from "@/components/ui/skeleton";
import type { Student, Teacher, SalaryGrade } from "@/lib/types";

export default function TreasuryPage() {
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [netProfit, setNetProfit] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  
  useEffect(() => {
    const fetchFinancials = async () => {
        setIsLoading(true);
        try {
            const [studentsSnap, teachersSnap, gradesSnap] = await Promise.all([
                getDocs(collection(db, "students")),
                getDocs(collection(db, "teachers")),
                getDocs(collection(db, "salaryGrades"))
            ]);

            const students = studentsSnap.docs.map(doc => doc.data() as Student);
            const teachers = teachersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
            const salaryGrades = gradesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));

            // Calculate total income from student balances
            const income = students.reduce((sum, student) => sum + (student.balance || 0), 0);
            setTotalIncome(income);
            
            // A simplified expense calculation for demonstration
            // A more accurate calculation would be based on the payroll page logic
            const expenses = teachers.reduce((sum, teacher) => {
                const grade = salaryGrades.find(g => g.id === teacher.salaryGradeId);
                // Placeholder: Assuming a base salary per teacher per month for simplicity
                return sum + (grade?.rate ? grade.rate * 30 : 2_000_000); // Simplified monthly salary
            }, 0);
            setTotalExpenses(expenses);

            setNetProfit(income - expenses);

        } catch (error) {
            console.error("Error fetching financial data:", error);
        } finally {
            setIsLoading(false);
        }
    };
    
    const unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
            fetchFinancials();
        } else {
            setIsLoading(false);
        }
    });

    return () => unsubscribe();
  }, []);


  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="G'azna" />

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
            title="Jami tushumlar (shu oy)"
            value={isLoading ? <Skeleton className="h-8 w-32" /> : `${totalIncome.toLocaleString('uz-UZ')} so'm`}
            icon={ArrowUpRight}
            headerTitleSize="text-sm"
            valueSize="text-2xl"
        />
        <StatCard
            title="Jami xarajatlar (shu oy)"
            value={isLoading ? <Skeleton className="h-8 w-32" /> : `${totalExpenses.toLocaleString('uz-UZ')} so'm`}
            icon={ArrowDownLeft}
            headerTitleSize="text-sm"
            valueSize="text-2xl"
        />
        <StatCard
            title="Sof foyda"
            value={isLoading ? <Skeleton className="h-8 w-32" /> : `${netProfit.toLocaleString('uz-UZ')} so'm`}
            icon={Wallet}
            headerTitleSize="text-sm"
            valueSize="text-2xl"
        />
      </div>

       <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
            <Card>
                <CardHeader>
                <CardTitle>Moliyaviy Oqim</CardTitle>
                <CardDescription>
                    Oylik va yillik miqyosda tushumlar va chiqimlarni taqqoslash.
                </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="h-[300px] w-full flex items-center justify-center bg-secondary rounded-md">
                        <p className="text-muted-foreground">Diagramma bu yerda bo'ladi</p>
                    </div>
                </CardContent>
            </Card>
        </div>

        <div className="lg:col-span-1">
            <Card className="h-full flex flex-col">
                <CardHeader className="flex flex-row items-start gap-4">
                    <div className="p-2 bg-primary/10 rounded-full border border-primary/20">
                        <Bot className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                        <CardTitle>AI Moliyaviy Yordamchi</CardTitle>
                        <CardDescription>Moliyaviy qarorlar qabul qilishda yordam.</CardDescription>
                    </div>
                </CardHeader>
                <CardContent className="flex-grow flex flex-col gap-4">
                     <div className="p-4 bg-muted/50 rounded-lg text-sm text-muted-foreground flex-grow">
                        <p className="font-semibold text-foreground mb-2">Suhbat tarixi:</p>
                        <p><span className="font-bold">Siz:</span> Kimning oyligini ko'tarsak bo'ladi?</p>
                        <p className="mt-2"><span className="font-bold text-primary">AI:</span> Hozircha bo'sh joy... Suhbatni boshlang.</p>
                    </div>
                    <Textarea placeholder="Masalan: Qaysi o'qituvchining ish samaradorligi yuqori?" />
                </CardContent>
                <CardFooter>
                    <Button className="w-full">
                        <Wand2 className="mr-2 h-4 w-4" />
                        Savol yuborish
                    </Button>
                </CardFooter>
            </Card>
        </div>
      </div>
    </div>
  );
}


"use client";

import { useEffect, useState, useCallback } from "react";
import { collection, getDocs, onSnapshot, query, where, writeBatch, doc } from "firebase/firestore";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { Calendar as CalendarIcon, ArrowUpRight, ArrowDownLeft, Wallet, Bot, Wand2, HandCoins, Smartphone, WalletCards, Landmark, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { db, auth } from "@/lib/firebase";
import { Skeleton } from "@/components/ui/skeleton";
import type { Teacher, SalaryGrade, Transaction } from "@/lib/types";
import { financialAssistant } from "@/ai/flows/financial-assistant";
import { TransactionsList } from "@/components/treasury/transactions-list";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";


type ConversationTurn = {
    speaker: 'user' | 'ai';
    text: string;
}

type MonthlyIncomeByMethod = {
    cash: number;
    click: number;
    transfer: number;
    terminal: number;
}

export default function TreasuryPage() {
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [netProfit, setNetProfit] = useState(0);
  const [monthlyIncomeByMethod, setMonthlyIncomeByMethod] = useState<MonthlyIncomeByMethod>({ cash: 0, click: 0, transfer: 0, terminal: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  
  const [aiQuery, setAiQuery] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [conversation, setConversation] = useState<ConversationTurn[]>([]);
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const { toast } = useToast();
  const router = useRouter();

  const fetchFinancials = useCallback(async () => {
        setIsLoading(true);
        try {
            const allConfirmedQuery = query(collection(db, "transactions"), where("status", "==", "confirmed"), where("type", "==", "student_payment"));
            
            const today = new Date();
            const monthStart = format(startOfMonth(today), 'yyyy-MM-dd');
            const monthEnd = format(endOfMonth(today), 'yyyy-MM-dd');
            
            const [teachersSnap, gradesSnap, allConfirmedSnap, monthlySnap] = await Promise.all([
                getDocs(collection(db, "teachers")),
                getDocs(collection(db, "salaryGrades")),
                getDocs(allConfirmedQuery),
                getDocs(query(
                    collection(db, "transactions"),
                    where("date", ">=", monthStart),
                    where("date", "<=", monthEnd),
                    where("type", "==", "student_payment")
                )),
            ]);

            // Calculate overall income
            const allTimeIncome = allConfirmedSnap.docs.reduce((sum, doc) => sum + doc.data().amount, 0);
            setTotalIncome(allTimeIncome);
            
            // Calculate monthly income breakdown
            const monthlyBreakdown: MonthlyIncomeByMethod = { cash: 0, click: 0, transfer: 0, terminal: 0 };
            monthlySnap.docs.forEach(doc => {
                const transaction = doc.data() as Transaction;
                if (transaction.status === 'confirmed') {
                    monthlyBreakdown[transaction.paymentMethod] += transaction.amount;
                }
            });
            setMonthlyIncomeByMethod(monthlyBreakdown);

            // Calculate expenses
            const teachers = teachersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
            const salaryGrades = gradesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryGrade));
            const expenses = teachers.reduce((sum, teacher) => {
                const grade = salaryGrades.find(g => g.id === teacher.salaryGradeId);
                return sum + (grade?.rate ? grade.rate * 80 : 2_000_000); // Placeholder: 80 lessons/month
            }, 0);
            setTotalExpenses(expenses);

            setNetProfit(allTimeIncome - expenses);

        } catch (error) {
            console.error("Error fetching financial data:", error);
        } finally {
            setIsLoading(false);
        }
  }, []);
  
  const handleTransactionChange = useCallback(() => {
    // Re-fetch financials after a transaction is confirmed or status changes
    fetchFinancials();
  }, [fetchFinancials]);


  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
        setCurrentUser(user);
        if (!user) {
            router.push('/login');
            setIsLoading(false);
            setTransactions([]);
        } else {
            if (user.email !== 'samandarsuhrobjonov@gmail.com') {
                router.push('/teacher/dashboard');
                return;
            }
            fetchFinancials();
        }
    });

    return () => unsubscribeAuth();
  }, [fetchFinancials, router]);

   useEffect(() => {
    if (!currentUser) return;

    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    // Removed the second 'where' clause to avoid needing a composite index.
    // Filtering by type will be done on the client side.
    const transactionsQuery = query(
        collection(db, "transactions"), 
        where("date", "==", dateStr)
    );

    const unsubscribeSnapshot = onSnapshot(transactionsQuery, (snapshot) => {
        const fetchedTransactions = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as Transaction))
          .filter(t => t.type === 'student_payment'); // Filter by type here

        setTransactions(fetchedTransactions);
    }, (error) => {
        console.error("Error listening to transactions:", error);
    });
    
    return () => unsubscribeSnapshot();
  }, [selectedDate, currentUser]);


  const handleAskAI = async () => {
    if (!aiQuery.trim()) return;

    setIsAiLoading(true);
    const currentQuery = aiQuery;
    setConversation(prev => [...prev, { speaker: 'user', text: currentQuery }]);
    setAiQuery('');

    try {
      const result = await financialAssistant({ query: currentQuery });
      setConversation(prev => [...prev, { speaker: 'ai', text: result.response }]);
    } catch (error) {
      console.error("Error with AI assistant:", error);
       setConversation(prev => [...prev, { speaker: 'ai', text: "Kechirasiz, hozir javob berishda xatolik yuz berdi. Iltimos, keyinroq qayta urinib ko'ring." }]);
    } finally {
      setIsAiLoading(false);
    }
  };
  
  const handleResetAllData = async () => {
      setIsResetting(true);
      try {
          const batch = writeBatch(db);
          const currentMonthYear = format(new Date(), 'yyyy-MM');

          const [studentsSnap, transactionsSnap, attendanceSnap, notificationsSnap, manualSalarySnap] = await Promise.all([
             getDocs(collection(db, "students")),
             getDocs(query(collection(db, "transactions"), where("type", "==", "student_payment"))),
             getDocs(collection(db, "attendance")),
             getDocs(collection(db, "notifications")),
             getDocs(query(collection(db, "transactions"), where("type", "==", "manual_salary_calculation"))),
          ]);
          
          // 1. Reset all students
          studentsSnap.forEach(studentDoc => {
              const studentRef = doc(db, "students", studentDoc.id);
              batch.update(studentRef, {
                  balance: 0,
                  previousDebt: 0,
                  balanceLastUpdated: currentMonthYear
              });
          });

          // 2. Delete all student payment transactions
          transactionsSnap.forEach(transactionDoc => {
              batch.delete(doc(db, "transactions", transactionDoc.id));
          });
          
          // 3. Delete all manual salary calculation transactions
          manualSalarySnap.forEach(transactionDoc => {
              batch.delete(doc(db, "transactions", transactionDoc.id));
          });
          
          // 4. Delete all attendance records
          attendanceSnap.forEach(attendanceDoc => {
              batch.delete(doc(db, "attendance", attendanceDoc.id));
          });

          // 5. Delete all notifications
          notificationsSnap.forEach(notificationDoc => {
              batch.delete(doc(db, "notifications", notificationDoc.id));
          });
          
          await batch.commit();

          toast({
              title: "Tizim tozalandi!",
              description: "Barcha o'quvchilar balansi, tranzaksiyalar, davomat va bildirishnomalar o'chirildi."
          });
          
          fetchFinancials();
          
      } catch (error) {
           console.error("Error resetting data:", error);
           toast({
               variant: "destructive",
               title: "Xatolik!",
               description: "Ma'lumotlarni tozalashda xatolik yuz berdi."
           });
      } finally {
          setIsResetting(false);
      }
  }


  return (
    <div className="flex flex-col gap-8">
       <PageHeader title="G'azna">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" disabled={isResetting}>
              <Trash2 className="mr-2 h-4 w-4" />
              Barcha Ma'lumotlarni Tozalash
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Haqiqatan ham o'chirmoqchimisiz?</AlertDialogTitle>
              <AlertDialogDescription>
                Bu harakatni qaytarib bo'lmaydi. Bu barcha o'quvchilarning balansini nollashtiradi, barcha to'lov tranzaksiyalarini, barcha davomat yozuvlarini va barcha bildirishnomalarni tizimdan butunlay o'chirib yuboradi.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
              <AlertDialogAction onClick={handleResetAllData} disabled={isResetting}>
                {isResetting ? "Tozalanmoqda..." : "Ha, o'chirish"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
            title="Jami tushumlar (tasdiqlangan)"
            value={isLoading ? <Skeleton className="h-8 w-32" /> : `${totalIncome.toLocaleString('uz-UZ')} so'm`}
            icon={ArrowUpRight}
            headerTitleSize="text-sm"
            valueSize="text-2xl"
        />
        <StatCard
            title="Jami xarajatlar (taxminiy)"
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

      <Card>
        <CardHeader>
          <CardTitle>Joriy oy tushumlari</CardTitle>
          <CardDescription>Ushbu oyda to'lov usullari bo'yicha tasdiqlangan tushumlar.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Naqd" value={isLoading ? <Skeleton className="h-6 w-24"/> : `${monthlyIncomeByMethod.cash.toLocaleString('uz-UZ')} so'm`} icon={HandCoins} cardClassName="bg-secondary" />
            <StatCard title="Click" value={isLoading ? <Skeleton className="h-6 w-24"/> : `${monthlyIncomeByMethod.click.toLocaleString('uz-UZ')} so'm`} icon={Smartphone} cardClassName="bg-purple-100 dark:bg-purple-900/50" />
            <StatCard title="Terminal" value={isLoading ? <Skeleton className="h-6 w-24"/> : `${monthlyIncomeByMethod.terminal.toLocaleString('uz-UZ')} so'm`} icon={WalletCards} cardClassName="bg-green-100 dark:bg-green-900/50" />
            <StatCard title="O'tkazma" value={isLoading ? <Skeleton className="h-6 w-24"/> : `${monthlyIncomeByMethod.transfer.toLocaleString('uz-UZ')} so'm`} icon={Landmark} cardClassName="border-blue-500/50" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
            <div>
                <CardTitle>To'lovlar tarixi</CardTitle>
                <CardDescription>Tanlangan sana uchun barcha to'lovlar.</CardDescription>
            </div>
              <Popover>
                <PopoverTrigger asChild>
                <Button
                    variant={"outline"}
                    className="w-[280px] justify-start text-left font-normal"
                >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(selectedDate, "PPP")}
                </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => setSelectedDate(date || new Date())}
                    initialFocus
                />
                </PopoverContent>
            </Popover>
        </CardHeader>
        <CardContent>
            <TransactionsList 
                transactions={transactions} 
                isLoading={isLoading}
                onTransactionConfirmed={handleTransactionChange}
            />
        </CardContent>
      </Card>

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
              <div className="p-4 bg-muted/50 rounded-lg text-sm text-muted-foreground flex-grow min-h-[150px] space-y-4 overflow-y-auto">
                <p className="font-semibold text-foreground mb-2">Suhbat tarixi:</p>
                {conversation.length === 0 ? (
                    <p><span className="font-bold text-primary">AI:</span> Hozircha bo'sh joy... Suhbatni boshlang.</p>
                ) : (
                    conversation.map((turn, index) => (
                        <p key={index}>
                            <span className={turn.speaker === 'user' ? "font-bold" : "font-bold text-primary"}>
                                {turn.speaker === 'user' ? "Siz: " : "AI: "}
                            </span>
                            {turn.text}
                        </p>
                    ))
                )}
                  {isAiLoading && <p><span className="font-bold text-primary">AI: </span>Yozmoqda...</p>}
            </div>
            <Textarea 
                placeholder="Masalan: Qaysi o'qituvchining ish samaradorligi yuqori?"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                disabled={isAiLoading}
            />
        </CardContent>
        <CardFooter>
            <Button className="w-full" onClick={handleAskAI} disabled={isAiLoading}>
                {isAiLoading ? "O'ylanmoqda..." : (
                    <>
                        <Wand2 className="mr-2 h-4 w-4" />
                        Savol yuborish
                    </>
                )}
            </Button>
        </CardFooter>
      </Card>
    </div>
  );

    
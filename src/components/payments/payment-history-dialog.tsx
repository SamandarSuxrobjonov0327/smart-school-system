
"use client";

import { useState, useEffect } from "react";
import { collection, query, where, getDocs, orderBy } from "firebase/firestore";
import { format } from "date-fns";

import { db } from "@/lib/firebase";
import type { Transaction } from "@/lib/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CheckCircle, Clock } from "lucide-react";
import { capitalizeWords } from "@/lib/utils";

type PaymentHistoryDialogProps = {
  studentId: string;
  studentName: string;
  children: React.ReactNode;
};

export function PaymentHistoryDialog({ studentId, studentName, children }: PaymentHistoryDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const fetchTransactions = async () => {
        setIsLoading(true);
        try {
          const q = query(
            collection(db, "transactions"),
            where("studentId", "==", studentId)
          );
          const querySnapshot = await getDocs(q);
          const fetchedTransactions = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
          } as Transaction));
          
          // Sort on the client side
          fetchedTransactions.sort((a, b) => {
            const dateA = a.createdAt?.toDate()?.getTime() || 0;
            const dateB = b.createdAt?.toDate()?.getTime() || 0;
            return dateB - dateA; // descending
          });

          setTransactions(fetchedTransactions);
        } catch (error) {
          console.error("Error fetching transactions: ", error);
        } finally {
          setIsLoading(false);
        }
      };
      fetchTransactions();
    }
  }, [isOpen, studentId]);

  const getStatusBadge = (status: 'pending' | 'confirmed') => {
    if (status === 'confirmed') {
      return (
        <Badge variant="default" className="bg-green-500 hover:bg-green-600">
          <CheckCircle className="mr-1 h-3 w-3" />
          Tasdiqlangan
        </Badge>
      );
    }
    return (
      <Badge variant="secondary">
        <Clock className="mr-1 h-3 w-3" />
        Kutilmoqda
      </Badge>
    );
  };
  
   const getPaymentMethodBadge = (method: string) => {
    switch (method) {
        case 'cash': return <Badge variant="secondary">Naqd</Badge>;
        case 'click': return <Badge variant="outline" className="border-purple-500 text-purple-500">Click</Badge>;
        case 'transfer': return <Badge variant="outline">O'tkazma</Badge>;
        case 'terminal': return <Badge variant="outline" className="border-green-600 text-green-600">Terminal</Badge>;
        default: return <Badge variant="outline">{method}</Badge>;
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>To'lovlar tarixi: {capitalizeWords(studentName)}</DialogTitle>
          <DialogDescription>
            Ushbu o'quvchi tomonidan amalga oshirilgan barcha to'lovlar ro'yxati.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <ScrollArea className="h-96">
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : transactions.length === 0 ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Bu o'quvchi uchun tranzaksiyalar topilmadi.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sana va vaqt</TableHead>
                    <TableHead className="text-right">Summa</TableHead>
                    <TableHead>To'lov usuli</TableHead>
                    <TableHead>Holati</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        {t.createdAt ? format(t.createdAt.toDate(), 'dd.MM.yyyy HH:mm') : 'N/A'}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {t.amount.toLocaleString('uz-UZ')} so'm
                      </TableCell>
                       <TableCell>{getPaymentMethodBadge(t.paymentMethod)}</TableCell>
                      <TableCell>{getStatusBadge(t.status)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}

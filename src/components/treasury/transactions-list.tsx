
"use client";

import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import type { Transaction } from "@/lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle } from "lucide-react";
import { capitalizeWords } from "@/lib/utils";

type TransactionsListProps = {
  transactions: Transaction[];
  isLoading: boolean;
  onTransactionConfirmed: () => void;
};

export function TransactionsList({ transactions, isLoading, onTransactionConfirmed }: TransactionsListProps) {
  const { toast } = useToast();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  
  const handleConfirm = async (transactionId: string) => {
    setConfirmingId(transactionId);
    try {
        const transactionRef = doc(db, "transactions", transactionId);
        await updateDoc(transactionRef, {
            status: 'confirmed'
        });
        toast({
            title: "Muvaffaqiyatli!",
            description: "To'lov tasdiqlandi va umumiy tushumga qo'shildi."
        });
        onTransactionConfirmed();
    } catch (error) {
        console.error("Error confirming transaction:", error);
        toast({
            variant: "destructive",
            title: "Xatolik!",
            description: "Tranzaksiyani tasdiqlashda xatolik yuz berdi."
        });
    } finally {
        setConfirmingId(null);
    }
  }

  const getPaymentMethodBadge = (method: string) => {
    switch (method) {
        case 'cash': return <Badge variant="secondary">Naqd</Badge>;
        case 'click': return <Badge variant="outline" className="border-purple-500 text-purple-500">Click</Badge>;
        case 'transfer': return <Badge variant="outline">O'tkazma</Badge>;
        case 'terminal': return <Badge variant="outline" className="border-green-600 text-green-600">Terminal</Badge>;
        default: return <Badge variant="outline">{method}</Badge>;
    }
  }

  if (isLoading) {
    return (
        <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
            ))}
        </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center text-muted-foreground p-8 border rounded-lg">
        <CheckCircle className="w-12 h-12 mb-4 text-green-500" />
        <h3 className="font-semibold">Tanlangan sana uchun to'lovlar yo'q!</h3>
        <p className="text-sm">Boshqa sanani tanlab ko'ring.</p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>O'quvchi</TableHead>
          <TableHead>Summa</TableHead>
          <TableHead>Usul</TableHead>
          <TableHead className="text-right">Holati</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.sort((a, b) => a.status.localeCompare(b.status)).map((t) => (
          <TableRow key={t.id}>
            <TableCell>
                <div className="font-medium">{capitalizeWords(t.studentName)}</div>
                <div className="text-sm text-muted-foreground">{capitalizeWords(t.className)}</div>
            </TableCell>
            <TableCell className="font-semibold">{t.amount.toLocaleString('uz-UZ')} so'm</TableCell>
            <TableCell>{getPaymentMethodBadge(t.paymentMethod)}</TableCell>
            <TableCell className="text-right">
                {t.status === 'pending' ? (
                     <Button 
                        size="sm"
                        onClick={() => handleConfirm(t.id)}
                        disabled={confirmingId === t.id}
                    >
                        {confirmingId === t.id ? "Tasdiqlanmoqda..." : "Tasdiqlash"}
                    </Button>
                ) : (
                    <Badge variant="default" className="bg-green-500 hover:bg-green-600">
                        <CheckCircle className="mr-1 h-3 w-3" />
                        Tasdiqlangan
                    </Badge>
                )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

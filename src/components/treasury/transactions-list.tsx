
"use client";

import { useState, useMemo } from "react";
import { doc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import type { Transaction } from "@/lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, AlertCircle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { capitalizeWords } from "@/lib/utils";

type TransactionsListProps = {
  transactions: Transaction[];
  isLoading: boolean;
  onTransactionConfirmed: () => void;
};

export function TransactionsList({ transactions, isLoading, onTransactionConfirmed }: TransactionsListProps) {
  const { toast } = useToast();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isConfirming, setIsConfirming] = useState(false);

  const pendingTransactions = useMemo(() => transactions.filter(t => t.status === 'pending'), [transactions]);
  const confirmedTransactions = useMemo(() => transactions.filter(t => t.status === 'confirmed'), [transactions]);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(pendingTransactions.map(t => t.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds(prev => [...prev, id]);
    } else {
      setSelectedIds(prev => prev.filter(selectedId => selectedId !== id));
    }
  };
  
  const handleConfirmSelected = async () => {
    if (selectedIds.length === 0) return;
    setIsConfirming(true);
    const batch = writeBatch(db);
    
    selectedIds.forEach(id => {
      const transactionRef = doc(db, "transactions", id);
      batch.update(transactionRef, { status: 'confirmed' });
    });

    try {
        await batch.commit();
        toast({
            title: "Muvaffaqiyatli!",
            description: `${selectedIds.length} ta to'lov tasdiqlandi.`
        });
        setSelectedIds([]);
        onTransactionConfirmed();
    } catch (error) {
        console.error("Error confirming transactions:", error);
        toast({
            variant: "destructive",
            title: "Xatolik!",
            description: "Tranzaksiyalarni tasdiqlashda xatolik yuz berdi."
        });
    } finally {
        setIsConfirming(false);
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
    <>
      {pendingTransactions.length > 0 && (
        <div className="flex items-center justify-end mb-4">
          <Button 
            onClick={handleConfirmSelected} 
            disabled={selectedIds.length === 0 || isConfirming}
          >
            {isConfirming ? "Tasdiqlanmoqda..." : `Tanlangan (${selectedIds.length}) to'lovni tasdiqlash`}
          </Button>
        </div>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[50px]">
              <Checkbox
                checked={pendingTransactions.length > 0 && selectedIds.length === pendingTransactions.length}
                onCheckedChange={(checked) => handleSelectAll(checked as boolean)}
                disabled={pendingTransactions.length === 0}
              />
            </TableHead>
            <TableHead>O'quvchi</TableHead>
            <TableHead>Summa</TableHead>
            <TableHead>Usul</TableHead>
            <TableHead className="text-right">Holati</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pendingTransactions.map((t) => (
            <TableRow key={t.id} data-state={selectedIds.includes(t.id) && "selected"}>
              <TableCell>
                <Checkbox
                  checked={selectedIds.includes(t.id)}
                  onCheckedChange={(checked) => handleSelectOne(t.id, checked as boolean)}
                />
              </TableCell>
              <TableCell>
                  <div className="font-medium">{capitalizeWords(t.studentName)}</div>
                  <div className="text-sm text-muted-foreground">{capitalizeWords(t.className)}</div>
              </TableCell>
              <TableCell className="font-semibold">{t.amount.toLocaleString('uz-UZ')} so'm</TableCell>
              <TableCell>{getPaymentMethodBadge(t.paymentMethod)}</TableCell>
              <TableCell className="text-right">
                  <Badge variant="destructive">
                      <AlertCircle className="mr-1 h-3 w-3" />
                      Kutilmoqda
                  </Badge>
              </TableCell>
            </TableRow>
          ))}
           {confirmedTransactions.map((t) => (
            <TableRow key={t.id} className="bg-muted/30">
              <TableCell>
                <Checkbox disabled />
              </TableCell>
              <TableCell>
                  <div className="font-medium">{capitalizeWords(t.studentName)}</div>
                  <div className="text-sm text-muted-foreground">{capitalizeWords(t.className)}</div>
              </TableCell>
              <TableCell className="font-semibold">{t.amount.toLocaleString('uz-UZ')} so'm</TableCell>
              <TableCell>{getPaymentMethodBadge(t.paymentMethod)}</TableCell>
              <TableCell className="text-right">
                  <Badge variant="default" className="bg-green-500 hover:bg-green-600">
                      <CheckCircle className="mr-1 h-3 w-3" />
                      Tasdiqlangan
                  </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

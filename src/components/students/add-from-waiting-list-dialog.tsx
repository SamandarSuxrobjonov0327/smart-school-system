
"use client";

import { useState, useEffect } from "react";
import { collection, query, where, getDocs, doc, updateDoc, writeBatch } from "firebase/firestore";
import { UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import type { Student } from "@/lib/types";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { capitalizeWords } from "@/lib/utils";
import { Checkbox } from "../ui/checkbox";

type AddFromWaitingListDialogProps = {
  classId: string;
  onStudentAdded: () => void;
};

export function AddFromWaitingListDialog({ classId, onStudentAdded }: AddFromWaitingListDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [waitingList, setWaitingList] = useState<Student[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen) {
      const fetchWaitingList = async () => {
        setIsLoading(true);
        try {
          const q = query(collection(db, "students"), where("classId", "==", "waiting_list"));
          const snapshot = await getDocs(q);
          const students = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
          setWaitingList(students);
        } catch (error) {
          console.error("Error fetching waiting list:", error);
          toast({ variant: "destructive", title: "Xatolik!", description: "Kutish zalidagi o'quvchilarni yuklashda xatolik." });
        } finally {
          setIsLoading(false);
        }
      };
      fetchWaitingList();
    }
  }, [isOpen, toast]);

  const handleSelectStudent = (studentId: string) => {
    setSelectedStudentIds(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleAddStudents = async () => {
    if (selectedStudentIds.length === 0) {
      toast({ variant: "destructive", title: "Hech kim tanlanmadi", description: "Sinfga qo'shish uchun kamida bitta o'quvchini tanlang." });
      return;
    }
    
    setIsSubmitting(true);
    const batch = writeBatch(db);

    selectedStudentIds.forEach(studentId => {
      const studentRef = doc(db, "students", studentId);
      batch.update(studentRef, { classId: classId });
    });

    try {
      await batch.commit();
      toast({
        title: "Muvaffaqiyatli!",
        description: `${selectedStudentIds.length} nafar o'quvchi sinfga qo'shildi.`,
      });
      onStudentAdded();
      setSelectedStudentIds([]);
      setIsOpen(false);
    } catch (error) {
      console.error("Error adding students to class:", error);
      toast({ variant: "destructive", title: "Xatolik!", description: "O'quvchilarni sinfga qo'shishda xatolik yuz berdi." });
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="mr-2 h-4 w-4" />
          Kutish zalidan qo'shish
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Kutish zalidan o'quvchi qo'shish</DialogTitle>
          <DialogDescription>
            Sinfga qo'shmoqchi bo'lgan o'quvchilarni tanlang.
          </DialogDescription>
        </DialogHeader>
        <Command className="rounded-lg border shadow-md mt-4">
          <CommandInput placeholder="O'quvchini qidirish..." />
          <CommandList>
            {isLoading && <CommandItem>Yuklanmoqda...</CommandItem>}
            <CommandEmpty>Kutish zalida o'quvchilar yo'q.</CommandEmpty>
            <CommandGroup>
              {waitingList.map((student) => (
                <CommandItem
                  key={student.id}
                  value={`${student.firstName} ${student.lastName} ${student.dateOfBirth}`}
                  onSelect={(e) => {
                    e.preventDefault();
                    handleSelectStudent(student.id);
                  }}
                  className="flex items-center gap-3 cursor-pointer"
                >
                  <Checkbox
                    checked={selectedStudentIds.includes(student.id)}
                    aria-label={`Select ${student.firstName}`}
                  />
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={student.avatarUrl} alt={student.firstName} />
                    <AvatarFallback>{student.firstName?.[0]}{student.lastName?.[0]}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">{capitalizeWords(student.firstName)} {capitalizeWords(student.lastName)}</p>
                    <p className="text-xs text-muted-foreground">{student.dateOfBirth}</p>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        <DialogFooter className="pt-4">
          <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
            Bekor qilish
          </Button>
          <Button onClick={handleAddStudents} disabled={isSubmitting || selectedStudentIds.length === 0}>
            {isSubmitting ? "Qo'shilmoqda..." : `Tanlangan (${selectedStudentIds.length}) o'quvchini qo'shish`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

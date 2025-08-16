
"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { Teacher } from "@/lib/types";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { format, parse } from "date-fns";

type SwitchAccountDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  teachers: Teacher[];
};

export function SwitchAccountDialog({ isOpen, onOpenChange, teachers }: SwitchAccountDialogProps) {
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSwitch = async () => {
    if (!selectedTeacher) {
        toast({
            variant: "destructive",
            title: "Xatolik!",
            description: "O'qituvchi tanlanmagan.",
        });
        return;
    }
    
    setIsLoading(true);
    try {
        // Since we don't store the password, we reconstruct it from the DoB
        // This assumes the DoB format in Firestore is "YYYY-MM-DD"
        const passwordFromDob = format(new Date(selectedTeacher.dateOfBirth), 'ddMMyyyy');

        await signInWithEmailAndPassword(auth, selectedTeacher.email, passwordFromDob);
        toast({
            title: "Muvaffaqiyatli!",
            description: `${selectedTeacher.firstName} ${selectedTeacher.lastName} akkauntiga o'tildi.`,
        });
        onOpenChange(false);
        // It might be necessary to reload the page to reflect the new user's permissions
        window.location.reload(); 
    } catch (error) {
        console.error(error);
        toast({
            variant: "destructive",
            title: "Xatolik!",
            description: "Akkauntga o'tishda xatolik. O'qituvchining tug'ilgan sanasi parol sifatida to'g'ri kelmayotgan bo'lishi mumkin.",
        });
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      onOpenChange(open);
      if (!open) {
        setSelectedTeacher(null);
      }
    }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Akkauntni almashtirish</DialogTitle>
          <DialogDescription>
            Boshqa o'qituvchi nomidan kirish uchun ro'yxatdan tanlang.
          </DialogDescription>
        </DialogHeader>
        <Command className="rounded-lg border shadow-md">
          <CommandInput placeholder="O'qituvchini qidirish..." />
          <CommandList>
            <CommandEmpty>Hech qanday o'qituvchi topilmadi.</CommandEmpty>
            <CommandGroup>
              {teachers.map((teacher) => (
                <CommandItem
                  key={teacher.id}
                  value={`${teacher.firstName} ${teacher.lastName} ${teacher.email}`}
                  onSelect={() => setSelectedTeacher(teacher)}
                  className="flex justify-between items-center"
                >
                  <div className="flex items-center gap-2">
                    <Avatar className="h-8 w-8">
                        <AvatarImage src={teacher.avatarUrl} alt={teacher.firstName} />
                        <AvatarFallback>{teacher.firstName[0]}{teacher.lastName[0]}</AvatarFallback>
                    </Avatar>
                    <div>
                        <p className="text-sm font-medium">{teacher.firstName} {teacher.lastName}</p>
                        <p className="text-xs text-muted-foreground">{teacher.email}</p>
                    </div>
                  </div>
                   {selectedTeacher?.id === teacher.id && <span className="text-xs text-primary">Tanlangan</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        {selectedTeacher && (
           <div className="mt-2 text-center text-sm text-muted-foreground">
             <p><span className="font-semibold">{selectedTeacher.firstName} {selectedTeacher.lastName}</span> akkauntiga o'tish.</p>
           </div>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Bekor qilish</Button>
          <Button onClick={handleSwitch} disabled={!selectedTeacher || isLoading}>
            {isLoading ? "O'tilmoqda..." : "O'tish"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

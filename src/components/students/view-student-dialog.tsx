
"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { Student } from "@/lib/types";
import { format } from "date-fns";

type ViewStudentDialogProps = {
  student: Student;
  children: React.ReactNode;
};

const DetailItem = ({ label, value }: { label: string, value: React.ReactNode }) => (
    <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className="font-medium">{value || 'N/A'}</div>
    </div>
);


export function ViewStudentDialog({ student, children }: ViewStudentDialogProps) {
  
  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'N/A';
    // Handles both yyyy-MM-dd and dd.MM.yyyy
    const date = new Date(dateString.split('.').reverse().join('-'));
    return format(date, 'PPP');
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
           <div className="flex items-center gap-4 mb-4">
                <Avatar className="w-16 h-16 text-2xl">
                    <AvatarImage src={student.avatarUrl} alt={`${student.firstName} ${student.lastName}`} />
                    <AvatarFallback>
                        {student.firstName?.charAt(0)}{student.lastName?.charAt(0)}
                    </AvatarFallback>
                </Avatar>
                <div>
                    <DialogTitle className="text-2xl">{student.firstName} {student.lastName}</DialogTitle>
                    <DialogDescription>Student Details</DialogDescription>
                </div>
            </div>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4 py-4">
            <DetailItem label="Date of Birth" value={student.dateOfBirth} />
            <DetailItem label="Admission Date" value={formatDate(student.admissionDate)} />
            <DetailItem label="Father's Name" value={student.fatherName} />
            <DetailItem label="Mother's Name" value={student.motherName} />
            <div className="col-span-2">
                 <DetailItem 
                    label="Phone Numbers" 
                    value={
                        <div className="flex flex-wrap gap-2">
                            {student.phoneNumbers?.map(phone => <Badge key={phone} variant="secondary">{phone}</Badge>)}
                        </div>
                    } 
                />
            </div>
             <div className="col-span-2">
                <DetailItem label="Address" value={student.address} />
            </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}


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
import { capitalizeWords } from "@/lib/utils";

type ViewStudentDialogProps = {
  student: Student;
  children: React.ReactNode;
};

const DetailItem = ({ label, value }: { label: string, value: React.ReactNode }) => (
    <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className="font-medium break-all">{value || 'N/A'}</div>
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
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
           <div className="flex items-center gap-4 mb-4">
                <Avatar className="w-16 h-16 text-2xl">
                    <AvatarImage src={student.avatarUrl} alt={`${student.firstName} ${student.lastName}`} />
                    <AvatarFallback>
                        {student.firstName?.charAt(0)}{student.lastName?.charAt(0)}
                    </AvatarFallback>
                </Avatar>
                <div>
                    <DialogTitle className="text-2xl">{capitalizeWords(student.firstName)} {capitalizeWords(student.lastName)}</DialogTitle>
                    <DialogDescription>Student Details</DialogDescription>
                </div>
            </div>
        </DialogHeader>
        <div className="space-y-6 py-4">
            <div className="grid grid-cols-2 gap-4">
                <DetailItem label="Date of Birth" value={student.dateOfBirth} />
                <DetailItem label="Admission Date" value={formatDate(student.admissionDate)} />
                <DetailItem label="Father's Name" value={capitalizeWords(student.fatherName)} />
                <DetailItem label="Mother's Name" value={capitalizeWords(student.motherName)} />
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
                 <div className="col-span-2">
                    <DetailItem label="Firebase ID" value={student.id} />
                </div>
            </div>

            {student.academicTrack && (
                 <div className="border-t pt-6 space-y-4">
                     <h4 className="text-base font-semibold">Yuqori sinf ma'lumotlari</h4>
                    <div className="grid grid-cols-2 gap-4">
                        <DetailItem label="O'qish yo'nalishi" value={student.academicTrack === 'local' ? "O'zbekiston OTM" : "Xorijiy OTM"} />
                    </div>
                     <DetailItem 
                        label="Asosiy fanlar" 
                        value={
                            <div className="flex flex-wrap gap-2">
                                {student.majorSubjects?.map(subject => <Badge key={subject}>{subject}</Badge>)}
                            </div>
                        } 
                    />
                     <DetailItem 
                        label="Majburiy fanlar" 
                        value={
                            <div className="flex flex-wrap gap-2">
                                {student.compulsorySubjects?.map(subject => <Badge key={subject} variant="outline">{subject}</Badge>)}
                            </div>
                        } 
                    />
                 </div>
            )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

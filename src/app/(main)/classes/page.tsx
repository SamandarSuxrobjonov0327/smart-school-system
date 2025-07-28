import Link from "next/link";
import { PlusCircle, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { mockClasses, mockStudents, mockTeachers } from "@/lib/mock-data";

export default function ClassesPage() {
    const getTeacherName = (teacherId: string) => {
        const teacher = mockTeachers.find(t => t.id === teacherId);
        return teacher ? `${teacher.firstName} ${teacher.lastName}` : 'N/A';
    }

    const getStudentCount = (classId: string) => {
        return mockStudents.filter(s => s.classId === classId).length;
    }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Classes">
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          Create New Class
        </Button>
      </PageHeader>
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {mockClasses.map((c) => (
             <Card key={c.id}>
                <CardHeader>
                    <CardTitle className="font-headline">{c.name}</CardTitle>
                    <CardDescription>Class Teacher: {getTeacherName(c.teacherId)}</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center text-muted-foreground">
                        <Users className="w-4 h-4 mr-2" />
                        <span>{getStudentCount(c.id)} students</span>
                    </div>
                </CardContent>
                <CardFooter>
                     <Button asChild className="w-full">
                        <Link href={`/classes/${c.id}`}>View Class</Link>
                    </Button>
                </CardFooter>
             </Card>
        ))}
      </div>
    </div>
  );
}

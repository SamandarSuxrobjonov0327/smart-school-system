import { PlusCircle } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { mockTeachers, mockSalaryGrades } from "@/lib/mock-data";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal } from "lucide-react"

export default function TeachersPage() {
    const getGradeName = (gradeId: string) => {
        return mockSalaryGrades.find(g => g.id === gradeId)?.name || 'N/A';
    }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Teachers">
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          Add New Teacher
        </Button>
      </PageHeader>
      
      <Card>
        <CardHeader>
            <CardTitle>All Teachers</CardTitle>
            <CardDescription>A list of all teachers in Zukko private school.</CardDescription>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Salary Grade</TableHead>
                        <TableHead>Hire Date</TableHead>
                        <TableHead>
                            <span className="sr-only">Actions</span>
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {mockTeachers.map((teacher) => (
                        <TableRow key={teacher.id}>
                            <TableCell>
                                <div className="flex items-center gap-3">
                                    <Avatar>
                                        <AvatarImage src={teacher.avatarUrl} alt={teacher.firstName} />
                                        <AvatarFallback>{teacher.firstName.charAt(0)}{teacher.lastName.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                    <div className="font-medium">{teacher.firstName} {teacher.lastName}</div>
                                </div>
                            </TableCell>
                            <TableCell>{teacher.subject}</TableCell>
                            <TableCell>
                                <Badge variant="outline">{teacher.department}</Badge>
                            </TableCell>
                            <TableCell>{getGradeName(teacher.salaryGradeId)}</TableCell>
                            <TableCell>{new Date(teacher.hireDate).toLocaleDateString()}</TableCell>
                            <TableCell>
                                <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button aria-haspopup="true" size="icon" variant="ghost">
                                    <MoreHorizontal className="h-4 w-4" />
                                    <span className="sr-only">Toggle menu</span>
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                    <DropdownMenuItem>Edit</DropdownMenuItem>
                                    <DropdownMenuItem>View Profile</DropdownMenuItem>
                                    <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
                                </DropdownMenuContent>
                                </DropdownMenu>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </CardContent>
      </Card>
    </div>
  );
}

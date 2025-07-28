import { Users, School, ClipboardCheck, AlertTriangle } from "lucide-react";

import { mockStudents, mockTeachers, mockNotifications } from "@/lib/mock-data";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { AttendanceChart } from "@/components/dashboard/attendance-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function DashboardPage() {
  const totalStudents = mockStudents.length;
  const totalTeachers = mockTeachers.length;
  const attendanceToday = "94%";
  const pendingActions = mockNotifications.filter(n => !n.read && n.type === 'alert').length;
  
  const recentTeachers = mockTeachers.slice(0, 5);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Dashboard" />
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Students" value={totalStudents.toString()} icon={Users} />
        <StatCard title="Total Teachers" value={totalTeachers.toString()} icon={Users} />
        <StatCard title="Attendance Today" value={attendanceToday} icon={ClipboardCheck} description="Across all classes"/>
        <StatCard title="Pending Actions" value={pendingActions.toString()} icon={AlertTriangle} description="Require admin review"/>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <div className="lg:col-span-4">
          <AttendanceChart />
        </div>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="font-headline">Recent Teachers</CardTitle>
          </CardHeader>
          <CardContent>
             <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Department</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {recentTeachers.map(teacher => (
                        <TableRow key={teacher.id}>
                            <TableCell className="font-medium">{teacher.firstName} {teacher.lastName}</TableCell>
                            <TableCell>{teacher.subject}</TableCell>
                            <TableCell>
                                <Badge variant="secondary">{teacher.department}</Badge>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

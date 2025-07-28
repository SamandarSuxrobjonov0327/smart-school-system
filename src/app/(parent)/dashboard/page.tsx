import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type AttendanceStatus = 'present' | 'absent' | 'late';

const mockParentData = {
    childName: 'StudentA1 FamilyA1',
    className: '5-C',
    attendance: {
        'Monday': [
            { period: 1, status: 'present' },
            { period: 2, status: 'present' },
            { period: 3, status: 'absent' },
            { period: 4, status: 'present' },
            { period: 5, status: 'late' },
        ],
        'Tuesday': [
            { period: 1, status: 'present' },
            { period: 2, status: 'present' },
            { period: 3, status: 'present' },
            { period: 4, status: 'present' },
            { period: 5, status: 'present' },
        ],
    } as Record<string, {period: number, status: AttendanceStatus}[]>
}

export default function ParentDashboardPage() {
    const getBadgeVariant = (status: AttendanceStatus) => {
        if (status === 'present') return 'default';
        if (status === 'absent') return 'destructive';
        if (status === 'late') return 'secondary';
    }
     const getBadgeStyle = (status: AttendanceStatus) => {
        if (status === 'present') return 'bg-green-500 hover:bg-green-600';
        if (status === 'absent') return 'bg-red-500 hover:bg-red-600';
        if (status === 'late') return 'bg-yellow-500 hover:bg-yellow-600 text-black';
    }


  return (
     <div className="flex flex-col min-h-screen bg-secondary">
      <header className="bg-background border-b p-4">
         <h1 className="text-xl font-bold font-headline">Zukko Parents Portal</h1>
      </header>
      <main className="flex-1 p-4 md:p-8">
        <PageHeader title={`Welcome, Parent of ${mockParentData.childName}`} />
      
      <Card>
        <CardHeader>
          <CardTitle>Weekly Attendance</CardTitle>
          <CardDescription>
            Hourly attendance for {mockParentData.childName} in class {mockParentData.className}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Object.entries(mockParentData.attendance).map(([day, records]) => (
                <div key={day}>
                    <h3 className="font-bold mb-2">{day}</h3>
                    <div className="flex items-center gap-2 flex-wrap">
                        {records.map(record => (
                            <div key={record.period} className="flex flex-col items-center gap-1">
                                <Badge className={cn("text-white", getBadgeStyle(record.status))}>
                                    {record.status.charAt(0).toUpperCase()}
                                </Badge>
                                <span className="text-xs text-muted-foreground">Period {record.period}</span>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
          </div>
        </CardContent>
      </Card>
      </main>
    </div>
  );
}

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { mockTimetable, mockClasses, mockTeachers } from "@/lib/mock-data";

export default function TimetablePage() {
    const timeSlots = [
        "08:20 - 09:05", "09:15 - 10:00", "10:10 - 10:55", "11:05 - 11:50",
        "12:00 - 12:45", "12:55 - 13:40", "13:50 - 14:35", "14:45 - 15:30"
    ];
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

    const getEntry = (day: string, period: number) => {
        return mockTimetable.find(e => e.day === day && e.period === period);
    }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Timetable">
        <Button>Create/Edit Timetable</Button>
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>School Timetable</CardTitle>
          <CardDescription>
            Weekly schedule for all classes. The system will warn about conflicts during creation.
          </CardDescription>
        </CardHeader>
        <CardContent>
            <div className="overflow-x-auto">
          <Table className="border">
            <TableHeader>
                <TableRow>
                    <TableHead>Time</TableHead>
                    {days.map(day => <TableHead key={day}>{day}</TableHead>)}
                </TableRow>
            </TableHeader>
            <TableBody>
                {timeSlots.map((slot, index) => (
                    <TableRow key={slot}>
                        <TableCell className="font-medium">{slot}</TableCell>
                        {days.map(day => {
                            const entry = getEntry(day, index + 1);
                            return (
                                <TableCell key={day}>
                                    {entry ? (
                                        <div className="p-2 rounded-lg bg-secondary text-secondary-foreground">
                                            <p className="font-bold">{mockClasses.find(c=>c.id === entry.classId)?.name}</p>
                                            <p>{entry.subject}</p>
                                            <p className="text-xs text-muted-foreground">{mockTeachers.find(t=>t.id === entry.teacherId)?.lastName}</p>
                                        </div>
                                    ) : null}
                                </TableCell>
                            )
                        })}
                    </TableRow>
                ))}
            </TableBody>
          </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

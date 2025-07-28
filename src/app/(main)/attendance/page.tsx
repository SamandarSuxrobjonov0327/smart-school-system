import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AttendancePage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Attendance" />
      <Card>
        <CardHeader>
          <CardTitle>Take Attendance</CardTitle>
          <CardDescription>
            Select a class and date to take or view attendance records. Teachers can only modify the current day's attendance before saving.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Attendance taking functionality will be implemented here.</p>
        </CardContent>
      </Card>
    </div>
  );
}

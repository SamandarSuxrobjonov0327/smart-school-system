import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function PayrollPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Payroll">
        <Button>Generate Monthly Report</Button>
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>Payroll Reports</CardTitle>
          <CardDescription>
            View and generate monthly payroll reports for all teachers. Salaries are calculated based on attendance and salary grades.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Payroll calculation and reporting functionality will be implemented here.</p>
        </CardContent>
      </Card>
    </div>
  );
}

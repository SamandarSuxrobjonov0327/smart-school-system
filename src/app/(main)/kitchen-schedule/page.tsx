import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function KitchenSchedulePage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Kitchen Schedule" />
      <Card>
        <CardHeader>
          <CardTitle>Weekly Kitchen Duty</CardTitle>
          <CardDescription>
            Schedule for kitchen staff and duties for the week.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Kitchen schedule functionality will be implemented here.</p>
        </CardContent>
      </Card>
    </div>
  );
}

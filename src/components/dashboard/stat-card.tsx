import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type StatCardProps = {
    title: string;
    value: React.ReactNode;
    icon: LucideIcon;
    description?: string;
    percentage?: number;
    headerTitleSize?: string;
    valueSize?: string;
    cardClassName?: string;
}

export function StatCard({ title, value, icon: Icon, description, percentage, headerTitleSize = "text-sm", valueSize = "text-2xl", cardClassName }: StatCardProps) {
    return (
        <Card className={cn(cardClassName)}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className={cn("font-medium", headerTitleSize)}>{title}</CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <div className={cn("font-bold", valueSize)}>{value}</div>
                {percentage !== undefined && (
                    <span className="text-sm font-semibold text-muted-foreground">
                        ({percentage}%)
                    </span>
                )}
              </div>
              {description && <p className="text-xs text-muted-foreground">{description}</p>}
            </CardContent>
        </Card>
    )
}

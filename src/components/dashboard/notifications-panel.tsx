
import { Bell, AlertTriangle, CheckCircle, Info } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { mockNotifications } from '@/lib/mock-data'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/hooks/use-translation'

const notificationIcons = {
  alert: <AlertTriangle className="h-5 w-5 text-destructive" />,
  info: <Info className="h-5 w-5 text-blue-500" />,
  request: <CheckCircle className="h-5 w-5 text-primary" />,
}

export function NotificationsPanel() {
  const { t } = useTranslation();
  const unreadCount = mockNotifications.filter(n => !n.read).length;

  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle>{t('notifications_title')}</CardTitle>
        <CardDescription>
          {t('notifications_unread').replace('{count}', unreadCount.toString())}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-1">
        {mockNotifications.map((notification) => (
          <div
            key={notification.id}
            className={cn(
              "flex items-start gap-4 rounded-lg border p-3 text-sm",
              !notification.read && "bg-secondary"
            )}
          >
            <div className="mt-1">{notificationIcons[notification.type]}</div>
            <div className="grid gap-1">
              <p className="font-semibold">{notification.title}</p>
              <p className="text-muted-foreground">{notification.description}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

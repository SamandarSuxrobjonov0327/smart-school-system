
"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, query, orderBy, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { Bell, AlertTriangle, CheckCircle, Info } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns';
import { uz, ru, enUS } from 'date-fns/locale';

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Notification } from '@/lib/types'
import { db, auth } from "@/lib/firebase";
import { cn } from '@/lib/utils'
import { useTranslation } from '@/hooks/use-translation'
import { Skeleton } from "../ui/skeleton";
import { ScrollArea } from "../ui/scroll-area";

const locales: Record<string, Locale> = { en: enUS, ru, uz };

const notificationIcons: Record<Notification['type'], React.ReactNode> = {
  alert: <AlertTriangle className="h-5 w-5 text-destructive" />,
  info: <Info className="h-5 w-5 text-blue-500" />,
  request: <CheckCircle className="h-5 w-5 text-primary" />,
}

export function NotificationsPanel() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { t, locale } = useTranslation();

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        const q = query(collection(db, "notifications"), orderBy("createdAt", "desc"));
        const unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
          const fetchedNotifications = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate().toISOString() || new Date().toISOString()
          } as Notification));
          setNotifications(fetchedNotifications);
          setIsLoading(false);
        }, (error) => {
          console.error("Error fetching notifications: ", error);
          setIsLoading(false);
        });
        return () => unsubscribeSnapshot();
      } else {
        setIsLoading(false);
        setNotifications([]);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  const handleMarkAsRead = async (id: string) => {
    const notificationRef = doc(db, "notifications", id);
    try {
      await updateDoc(notificationRef, { read: true });
    } catch (error) {
      console.error("Error marking notification as read: ", error);
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle>{t('notifications_title')}</CardTitle>
        <CardDescription>
          {t('notifications_unread').replace('{count}', unreadCount.toString())}
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-96">
            <div className="p-2 space-y-2">
            {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)
            ) : notifications.length === 0 ? (
                <div className="text-center text-muted-foreground p-8">Bildirishnomalar yo'q.</div>
            ) : (
                notifications.map((notification) => (
                <div
                    key={notification.id}
                    className={cn(
                    "flex items-start gap-4 rounded-lg border p-3 text-sm cursor-pointer hover:bg-secondary/50",
                    !notification.read && "bg-secondary"
                    )}
                    onClick={() => !notification.read && handleMarkAsRead(notification.id)}
                >
                    <div className="mt-1">{notificationIcons[notification.type]}</div>
                    <div className="grid gap-1">
                    <p className="font-semibold">{notification.title}</p>
                    <p className="text-muted-foreground">{notification.description}</p>
                    <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true, locale: locales[locale] })}
                    </p>
                    </div>
                     {!notification.read && (
                        <div className="w-2 h-2 rounded-full bg-primary self-center ml-auto shrink-0"></div>
                    )}
                </div>
                ))
            )}
            </div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}

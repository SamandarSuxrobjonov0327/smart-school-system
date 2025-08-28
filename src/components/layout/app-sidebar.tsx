"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Banknote, Bell, CalendarDays, ChefHat, LogOut, ChevronDown, ClipboardCheck, Home, LayoutDashboard, School, Settings, Users, UserCog, CreditCard, ClipboardList, Landmark, Megaphone, FileWarning, BedDouble } from "lucide-react"
import { useState, useEffect } from "react"
import { onAuthStateChanged, signOut, User } from "firebase/auth";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { auth, db } from "@/lib/firebase"
import { cn } from "@/lib/utils"
import { useTranslation } from "@/hooks/use-translation"
import type { Teacher } from "@/lib/types"
import { collection, getDocs } from "firebase/firestore"
import { SwitchAccountDialog } from "./switch-account-dialog"
import { Badge } from "../ui/badge"

async function getTeachers(): Promise<Teacher[]> {
    const teachersSnapshot = await getDocs(collection(db, "teachers"));
    return teachersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Teacher));
}


function CollapsibleMenu({ item, pathname }: { item: any, pathname: string }) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const [isOpen, setIsOpen] = useState(true);
  const { t } = useTranslation();
  
  const handleLinkClick = () => {
    if (isMobile) {
      setOpenMobile(false)
    }
  }

  if (!item.isCollapsible || !item.items) return null;

  return (
    <Collapsible defaultOpen={true} key={item.label} open={isOpen} onOpenChange={setIsOpen} className="w-full">
      <CollapsibleTrigger asChild>
        <div className={cn('flex items-center justify-between w-full text-xs font-headline uppercase text-muted-foreground px-4 py-2 cursor-pointer', state === 'collapsed' ? 'hidden' : '')}>
          {t(item.label)}
          <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-200", isOpen && "rotate-180")} />
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        {item.items.map((subItem: any) => (
          <SidebarMenuItem key={subItem.href}>
            <Link href={subItem.href} onClick={handleLinkClick}>
              <SidebarMenuButton
                isActive={pathname === subItem.href}
                tooltip={t(subItem.label)}
                className="justify-start"
              >
                <subItem.icon />
                <span>{t(subItem.label)}</span>
              </SidebarMenuButton>
            </Link>
          </SidebarMenuItem>
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}


export function AppSidebar() {
  const pathname = usePathname()
  const { state, isMobile, setOpenMobile } = useSidebar()
  const { t } = useTranslation();
  const [user, setUser] = useState<User | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [isSwitchAccountOpen, setIsSwitchAccountOpen] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'teacher' | 'parent' | null>(null);


  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
        setUser(currentUser);
        if (currentUser) {
            const teacherData = await getTeachers();
            setTeachers(teacherData);
            
            if (currentUser.email === 'samandarsuhrobjonov@gmail.com') {
                setUserRole('admin');
            } else {
                const token = await currentUser.getIdTokenResult();
                if (token.claims.admin) {
                    setUserRole('admin');
                } else if (teacherData.some(t => t.id === currentUser.uid)) {
                    setUserRole('teacher');
                } else {
                     setUserRole('parent');
                }
            }
        } else {
            setTeachers([]);
            setUserRole(null);
        }
    });

    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
      try {
          await signOut(auth);
          window.location.href = '/login';
      } catch (error) {
          console.error("Error signing out: ", error);
      }
  };


  const adminMenuItems = [
    { href: "/dashboard", label: "sidebar_dashboard", icon: LayoutDashboard },
    {
      label: "sidebar_academic",
      isCollapsible: true,
      items: [
        { href: "/teachers", label: "sidebar_teachers", icon: Users },
        { href: "/classes", label: "sidebar_classes", icon: School },
        { href: "/attendance", label: "sidebar_attendance", icon: ClipboardCheck },
        { href: "/timetable", label: "sidebar_timetable", icon: CalendarDays },
        { href: "/high-school-schedule", label: "Yuqori sinflar jadvali", icon: ClipboardList },
        { href: "/unaccounted-lessons", label: "Hisoblanmagan darslar", icon: FileWarning },
      ],
    },
    {
      label: "sidebar_operational",
      isCollapsible: true,
      items: [
          { href: "/payroll", label: "sidebar_payroll", icon: Banknote },
          { href: "/kitchen-schedule", label: "sidebar_kitchen", icon: ChefHat },
          { href: "/payments", label: "sidebar_payments", icon: CreditCard },
          { href: "/treasury", label: "sidebar_treasury", icon: Landmark },
          { href: "/admissions", label: "sidebar_admissions", icon: ClipboardList },
          { href: "/announcements", label: "sidebar_announcements", icon: Megaphone },
          { href: "/dormitory", label: "sidebar_dormitory", icon: BedDouble },
      ]
    },
    { href: "/settings", label: "sidebar_settings", icon: Settings },
  ];

  const teacherMenuItems = [
      { href: "/teacher/dashboard", label: "sidebar_dashboard", icon: LayoutDashboard },
  ];

  const menuItems = userRole === 'admin' ? adminMenuItems : userRole === 'teacher' ? teacherMenuItems : [];

  const isActive = (href: string) => {
    // Handle the case where the root path should also be active for /dashboard
    if(href === '/dashboard') return pathname === href || pathname === '/';
    return pathname.startsWith(href)
  }
  
  const handleLinkClick = () => {
    if (isMobile) {
      setOpenMobile(false)
    }
  }
  
  const getAvatarFallback = () => {
    if (!user) return 'U';
    if (user.displayName) {
      const names = user.displayName.split(' ');
      return names.map(n => n[0]).join('');
    }
    if (user.email) {
      return user.email.charAt(0).toUpperCase();
    }
    return 'U';
  }
  
  const renderRoleBadge = () => {
      if (!userRole) return null;
      const roleText = {
          admin: "Admin",
          teacher: "O'qituvchi",
          parent: "Ota-ona"
      }[userRole];
      
      const variant = {
          admin: 'destructive',
          teacher: 'secondary',
          parent: 'outline'
      }[userRole] as "destructive" | "secondary" | "outline";
      
      return <Badge variant={variant}>{roleText}</Badge>
  }

  return (
    <Sidebar>
      <SidebarHeader className="h-16 flex items-center p-4">
        <Link href="/" className="flex items-center gap-2" onClick={handleLinkClick}>
           <div className="bg-primary rounded-lg p-2 flex items-center justify-center">
            <School className="w-6 h-6 text-primary-foreground" />
           </div>
          <span className={cn('font-headline text-xl font-bold', state === 'collapsed' && 'hidden')}>Zukko</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {menuItems.map((item) =>
            item.isCollapsible ? (
              <CollapsibleMenu key={item.label} item={item} pathname={pathname}/>
            ) : (
              <SidebarMenuItem key={item.href}>
                <Link href={item.href} onClick={handleLinkClick}>
                  <SidebarMenuButton isActive={isActive(item.href)} tooltip={t(item.label)} className="justify-start">
                    <item.icon />
                    <span>{t(item.label)}</span>
                  </SidebarMenuButton>
                </Link>
              </SidebarMenuItem>
            )
          )}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" className={cn('w-full justify-start items-center gap-2 p-4 h-auto', state === 'collapsed' ? 'px-0 justify-center' : '')}>
                     <Avatar className={cn(state === 'collapsed' ? 'w-8 h-8' : 'w-10 h-10')}>
                        <AvatarImage src={user?.photoURL || undefined} alt={user?.displayName || 'User'} />
                        <AvatarFallback>{getAvatarFallback()}</AvatarFallback>
                    </Avatar>
                    <div className={cn('flex-grow text-left', state === 'collapsed' && 'hidden')}>
                        <p className="font-semibold text-sm truncate">{user?.displayName || user?.email || 'Foydalanuvchi'}</p>
                        <div className="flex items-center gap-2">
                           {renderRoleBadge()}
                        </div>
                    </div>
                    <ChevronDown className={cn("w-4 h-4", state === 'collapsed' && 'hidden')} />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-64 mb-2 ml-2" side="top" align="start">
                {userRole === 'admin' && (
                    <DropdownMenuItem onSelect={() => setIsSwitchAccountOpen(true)}>
                        <UserCog className="mr-2 h-4 w-4" />
                        <span>Akkauntni almashtirish</span>
                    </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Chiqish</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>

        <SwitchAccountDialog 
            isOpen={isSwitchAccountOpen} 
            onOpenChange={setIsSwitchAccountOpen}
            teachers={teachers}
        />

      </SidebarFooter>
    </Sidebar>
  )
}

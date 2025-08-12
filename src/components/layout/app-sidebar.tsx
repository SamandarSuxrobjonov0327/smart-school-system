
"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Banknote, Bell, CalendarDays, ChefHat, ChevronDown, ClipboardCheck, Home, LayoutDashboard, School, Settings, Users } from "lucide-react"
import { useState, useEffect } from "react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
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
import { mockUser } from "@/lib/mock-data"
import { cn } from "@/lib/utils"
import { useTranslation } from "@/hooks/use-translation"

function CollapsibleMenu({ item }: { item: any }) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    setIsOpen(true);
  }, []);
  
  const handleLinkClick = () => {
    if (isMobile) {
      setOpenMobile(false)
    }
  }

  if (!item.isCollapsible || !item.items) return null;

  return (
    <Collapsible defaultOpen={false} key={item.label} open={isOpen} onOpenChange={setIsOpen} className="w-full">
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
                isActive={usePathname() === subItem.href}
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

  const menuItems = [
    { href: "/", label: "sidebar_dashboard", icon: LayoutDashboard },
    {
      label: "sidebar_academic",
      isCollapsible: true,
      items: [
        { href: "/teachers", label: "sidebar_teachers", icon: Users },
        { href: "/classes", label: "sidebar_classes", icon: School },
        { href: "/attendance", label: "sidebar_attendance", icon: ClipboardCheck },
        { href: "/timetable", label: "sidebar_timetable", icon: CalendarDays },
      ],
    },
    {
      label: "sidebar_operational",
      isCollapsible: true,
      items: [
          { href: "/payroll", label: "sidebar_payroll", icon: Banknote },
          { href: "/kitchen-schedule", label: "sidebar_kitchen", icon: ChefHat },
      ]
    },
    { href: "/settings", label: "sidebar_settings", icon: Settings },
  ]

  const isActive = (href: string) => {
    return pathname === href
  }
  
  const handleLinkClick = () => {
    if (isMobile) {
      setOpenMobile(false)
    }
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
              <CollapsibleMenu key={item.label} item={item} />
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
        <div className={cn('p-4 flex items-center justify-between gap-2 transition-all', state === 'collapsed' ? 'flex-col' : '')}>
           <Avatar className={cn(state === 'collapsed' ? 'w-8 h-8' : 'w-10 h-10')}>
              <AvatarImage src={mockUser.avatarUrl} alt={mockUser.name} />
              <AvatarFallback>{mockUser.name.charAt(0)}</AvatarFallback>
            </Avatar>
            <div className={cn('flex-grow', state === 'collapsed' && 'hidden')}>
                <p className="font-semibold text-sm">{mockUser.name}</p>
                <p className="text-xs text-muted-foreground">{mockUser.email}</p>
            </div>
            <Button variant="ghost" size="icon" className={cn('rounded-full', state === 'collapsed' && 'hidden')}>
                <ChevronDown className="w-4 h-4" />
            </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}

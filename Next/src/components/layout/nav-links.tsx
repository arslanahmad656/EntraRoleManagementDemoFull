"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  LayoutDashboard,
  ShieldCheck,
  Truck,
} from "lucide-react";

import { cn } from "@/lib/utils";

type NavLinksProps = {
  showAdmin: boolean;
  mobile?: boolean;
};

const baseLinks = [
  {
    href: "/dashboard",
    label: "Dashboard",
    description: "KPIs and live activity",
    icon: LayoutDashboard,
  },
  {
    href: "/orders",
    label: "Orders",
    description: "Customer commitments and notes",
    icon: ClipboardList,
  },
  {
    href: "/dispatch",
    label: "Dispatch",
    description: "Drivers and execution board",
    icon: Truck,
  },
];

const adminLinks = [
  {
    href: "/admin/invitations",
    label: "Guest Invitations",
    description: "Invite guests and review target roles",
    icon: ShieldCheck,
  },
  {
    href: "/admin/users",
    label: "User Access",
    description: "Local lifecycle and guest tools",
    icon: ShieldCheck,
  },
];

export function NavLinks({ showAdmin, mobile = false }: NavLinksProps) {
  const pathname = usePathname();
  const links = showAdmin ? [...baseLinks, ...adminLinks] : baseLinks;

  return (
    <nav className={cn("space-y-2", mobile ? "pt-6" : "pt-2")}>
      {links.map((link) => {
        const Icon = link.icon;
        const active =
          pathname === link.href || pathname.startsWith(`${link.href}/`);

        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "flex items-start gap-3 rounded-2xl border px-4 py-3 transition-all",
              active
                ? "border-primary/20 bg-primary/10 shadow-sm"
                : "border-transparent hover:border-border/80 hover:bg-background/80",
            )}
          >
            <span
              className={cn(
                "mt-0.5 rounded-xl p-2",
                active
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground",
              )}
            >
              <Icon className="size-4" />
            </span>
            <span className="space-y-1">
              <span className="block text-sm font-medium text-foreground">
                {link.label}
              </span>
              <span className="block text-xs leading-5 text-muted-foreground">
                {link.description}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

import { UserRole } from "@baba-tjba/shared";
import type { LucideIcon } from "lucide-react";
import {
  CalendarDays,
  Home,
  Landmark,
  Star,
  Trophy,
  User,
  UserPlus,
  Waves,
} from "lucide-react";
import type { PublicUser } from "@/lib/api";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Exibido na bottom nav em mobile */
  primary?: boolean;
  /** Se definido, só estes papéis veem o item */
  roles?: UserRole[];
  /** Oculto da navegação (ex.: perfil no menu do usuário) */
  showInNav?: boolean;
};

export const PERFIL_PATH = "/perfil";

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Início", icon: Home, primary: true },
  { href: "/partidas", label: "Partidas", icon: CalendarDays, primary: true },
  { href: "/mares", label: "Marés", icon: Waves, primary: true },
  { href: "/bavi", label: "BaVi", icon: Trophy },
  { href: "/rankings", label: "Rankings", icon: Star },
  {
    href: "/financeiro",
    label: "Financeiro",
    icon: Landmark,
    roles: [UserRole.DIRETORIA],
  },
  {
    href: "/usuarios",
    label: "Usuários",
    icon: UserPlus,
    roles: [UserRole.DIRETORIA],
  },
  {
    href: PERFIL_PATH,
    label: "Perfil",
    icon: User,
    showInNav: false,
  },
];

export function navItemsForUser(user: PublicUser | null): NavItem[] {
  if (!user) return [];
  return NAV_ITEMS.filter((item) => {
    if (item.showInNav === false) return false;
    if (!item.roles) return true;
    return item.roles.includes(user.role as UserRole);
  });
}

export function canCreateMatch(user: PublicUser | null): boolean {
  return user?.role === UserRole.DIRETORIA;
}

function isPrimary(item: NavItem, user: PublicUser | null): boolean {
  // Com o botão + no centro, um quarto item equilibra os dois lados.
  return Boolean(item.primary) || (canCreateMatch(user) && item.href === "/rankings");
}

export function primaryNavItems(user: PublicUser | null): NavItem[] {
  return navItemsForUser(user).filter((item) => isPrimary(item, user));
}

export function secondaryNavItems(user: PublicUser | null): NavItem[] {
  return navItemsForUser(user).filter((item) => !isPrimary(item, user));
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
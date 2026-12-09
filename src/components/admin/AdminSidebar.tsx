"use client";
import { useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  FolderKanban,
  BarChart3,
  LogOut,
  ExternalLink,
  Home,
  User,
  Mail,
  Star,
  Menu,
  X,
} from "lucide-react";
import { signOut } from "next-auth/react";

const groups = [
  {
    title: "Workspace",
    items: [
      { name: "Projects", icon: FolderKanban, href: "/admin/projects" },
      { name: "Homepage", icon: Star, href: "/admin/homepage" },
    ],
  },
  {
    title: "Website content",
    items: [
      { name: "Hero", icon: Home, href: "/admin/content/hero" },
      { name: "About", icon: User, href: "/admin/content" },
      { name: "Contact", icon: Mail, href: "/admin/content/contact" },
    ],
  },
  {
    title: "Insights",
    items: [{ name: "Analytics", icon: BarChart3, href: "/admin/analytics" }],
  },
];

function SidebarNavigation({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <>
      <Link href="/admin/projects" onClick={onNavigate} className="admin-brand">
        <Image
          src="/images/footer-logo.svg"
          alt="Amr Yousry Creatives"
          width={146}
          height={49}
          style={{ width: 146, height: "auto" }}
          priority
        />
        <span>Portfolio workspace</span>
      </Link>
      <nav aria-label="Administration" className="admin-navigation">
        {groups.map((group) => (
          <div key={group.title}>
            <p>{group.title}</p>
            {group.items.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/admin/content" &&
                  pathname.startsWith(item.href + "/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                >
                  <item.icon size={18} aria-hidden="true" />
                  {item.name}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="admin-nav-footer">
        <Link href="/" target="_blank" rel="noopener noreferrer">
          <ExternalLink size={17} />
          View website
        </Link>
        <button onClick={() => signOut({ callbackUrl: "/" })}>
          <LogOut size={17} />
          Log out
        </button>
      </div>
    </>
  );
}

export default function AdminSidebar() {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  function closeNavigation() {
    dialog.current?.close();
  }

  return (
    <>
      <aside className="admin-sidebar">
        <SidebarNavigation pathname={pathname} />
      </aside>
      <div className="admin-mobile-bar">
        <Image
          src="/images/footer-logo.svg"
          alt="Amr Yousry Creatives"
          width={126}
          height={42}
          style={{ width: 126, height: "auto" }}
        />
        <button
          aria-label="Open navigation"
          onClick={() => dialog.current?.showModal()}
        >
          <Menu size={22} />
        </button>
      </div>
      <dialog ref={dialog} className="admin-nav-dialog" aria-label="Navigation">
        <div className="admin-nav-sheet">
          <button
            className="admin-nav-close"
            aria-label="Close navigation"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
          <SidebarNavigation pathname={pathname} onNavigate={closeNavigation} />
        </div>
      </dialog>
    </>
  );
}

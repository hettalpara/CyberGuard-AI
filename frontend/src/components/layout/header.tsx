"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Search } from "lucide-react";
import { ThemeToggle } from "@/components/common/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function Header() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const q = query.trim();
    if (q.includes(".") || q.startsWith("http")) {
      router.push(`/analyzer?url=${encodeURIComponent(q)}`);
    } else {
      router.push(`/history?search=${encodeURIComponent(q)}`);
    }
    setQuery("");
  };

  return (
    <header className="header-cg">
      {/* Global Search Bar */}
      <form onSubmit={handleSearch} className="search-cg">
        <Search size={16} />
        <input 
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search scans, reports, URLs..." 
        />
      </form>

      {/* Header Actions */}
      <div className="header-right-cg">
        {/* Dark/Light Theme Toggle */}
        <ThemeToggle />

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger className="cursor-pointer text-inherit hover:text-white transition-colors relative" aria-label="Notifications">
            <Bell size={18} />
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 bg-[var(--panel)] border-[var(--line)] p-0 rounded-lg shadow-xl text-xs">
            <div className="px-3.5 py-2.5 border-b border-[var(--line)] font-bold text-[var(--text)]">
              SECURITY NOTIFICATIONS
            </div>
            <div className="p-3 text-[11px] text-[var(--muted)] space-y-2">
              <div className="p-2 rounded bg-[var(--panel-2)] border border-[var(--line)]">
                <span className="font-semibold text-[var(--text)] block">Threat Intelligence Active</span>
                <span>All threat feeds synchronized.</span>
              </div>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

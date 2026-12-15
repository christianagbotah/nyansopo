"use client";
// ── Ctrl+K / ⌘K command palette ─────────────────────────────────────────
// Fuzzy-jumps across every module, child tab and class deep-link the current
// session may open (the same permission-gated nav tree from the sidebar),
// plus quick actions: sync queue, toggle theme, AI assistant, sign out.
// iEduPro parity: the legacy sidebar's student quick-search box — typing a
// learner's name or index number finds them here too (staff with
// students.view only) and opens their profile directly.
import { useEffect, useMemo, useState } from "react";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator,
} from "@/components/ui/command";
import { RefreshCcw, Moon, Sun, LogOut, Search, CircleHelp } from "lucide-react";
import { useStore, type ModuleId, type NavTarget } from "@/lib/store";
import { flushQueue, apiGet } from "@/lib/api";
import { toast } from "@/hooks/use-toast";

type PaletteNavItem = { id: string; label: string; icon: any; target?: NavTarget; children?: { id: string; label: string; target?: NavTarget; children?: { label: string; target?: NavTarget }[] }[] };

type StudentHit = { id: string; name: string; nyansapoIndex: string; classroom: string; classroomId: string | null };

export function CommandPalette({
  items, open, setOpen, onToggleTheme, theme, onOpenHelp,
}: {
  items: PaletteNavItem[];
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onToggleTheme: () => void;
  theme: string;
  onOpenHelp: () => void;
}) {
  const { setModule, logout, queue, session, currentSchoolId } = useStore();
  const [query, setQuery] = useState("");
  const [studentHits, setStudentHits] = useState<StudentHit[]>([]);
  const canSearchStudents = !!session?.permissions?.includes("students.view") && !!currentSchoolId;

  // global shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [setOpen]);

  // reset the search when the palette closes (event handler, not an effect)
  const handleOpenChange = (o: boolean) => {
    setOpen(o);
    if (!o) { setQuery(""); setStudentHits([]); }
  };

  // debounced server-side student search (name / index / guardian) — the
  // legacy sidebar box jumped straight to the student's details page.
  // Stale hits are hidden at render time (no setState-in-effect).
  useEffect(() => {
    const q = query.trim();
    if (!canSearchStudents || q.length < 2) return;
    const t = setTimeout(() => {
      apiGet<{ students: StudentHit[] }>(`/api/school/${currentSchoolId}/students?search=${encodeURIComponent(q)}`)
        .then((d) => setStudentHits((d.students ?? []).slice(0, 6)))
        .catch(() => setStudentHits([]));
    }, 250);
    return () => clearTimeout(t);
  }, [query, canSearchStudents, currentSchoolId]);
  const visibleStudentHits = query.trim().length >= 2 ? studentHits : [];

  const run = (fn: () => void) => { setOpen(false); fn(); };
  const go = (m: string, t?: NavTarget) => run(() => setModule(m as ModuleId, t));

  // flatten class deep-links (students/classes grandchildren) once
  const classLinks = useMemo(() => {
    const out: { label: string; module: string; target?: NavTarget }[] = [];
    for (const item of items) {
      for (const child of item.children ?? []) {
        for (const g of child.children ?? []) {
          if (g.target?.classroomId) out.push({ label: `${g.label} · ${item.label}`, module: item.id, target: g.target });
        }
      }
    }
    return out;
  }, [items]);

  return (
    <CommandDialog open={open} onOpenChange={handleOpenChange} className="max-w-xl">
      <CommandInput value={query} onValueChange={setQuery} placeholder="Search modules, classes, students…" />
      <CommandList>
        <CommandEmpty>No matches — try another word.</CommandEmpty>

        {visibleStudentHits.length > 0 && (
          <>
            <CommandGroup heading="Students">
              {visibleStudentHits.map((s) => (
                <CommandItem
                  key={s.id}
                  value={`student ${s.name} ${s.nyansapoIndex} ${s.classroom}`}
                  onSelect={() => go("students", { studentId: s.id, ...(s.classroomId ? { classroomId: s.classroomId } : {}) })}
                >
                  <Search className="size-4 text-muted-foreground" />
                  <span className="truncate">{s.name}</span>
                  <span className="ml-auto text-[11px] text-muted-foreground shrink-0">{s.classroom} · {s.nyansapoIndex}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        <CommandGroup heading="Modules">
          {items.map((item) => (
            <CommandItem key={`${item.id}-${item.target?.tab ?? ""}`} value={`${item.label} ${item.id}`} onSelect={() => go(item.id, item.target)}>
              <item.icon className="size-4 text-muted-foreground" />
              <span>{item.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        {classLinks.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Jump to class">
              {classLinks.map((c) => (
                <CommandItem key={`${c.module}-${c.target?.classroomId}`} value={`${c.label} class`} onSelect={() => go(c.module, c.target)}>
                  <Search className="size-4 text-muted-foreground" />
                  <span>{c.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        <>
          <CommandSeparator />
          <CommandGroup heading="Actions">
            {queue.length > 0 && (
              <CommandItem value="sync offline queue" onSelect={() => run(async () => {
                const res = await flushQueue();
                if (res.synced) toast({ title: `Synced ${res.synced} action${res.synced > 1 ? "s" : ""}` });
                if (res.conflicts) toast({ title: `${res.conflicts} conflict(s) held for review`, description: "Newer server data exists — an administrator resolves them in the Sync Center." });
                if (res.failed) toast({ title: `${res.failed} failed`, description: res.messages.join(" · "), variant: "destructive" });
              })}>
                <RefreshCcw className="size-4 text-muted-foreground" />
                <span>Sync offline queue ({queue.length})</span>
              </CommandItem>
            )}
            <CommandItem value="toggle theme dark light" onSelect={() => run(onToggleTheme)}>
              {theme === "light" ? <Moon className="size-4 text-muted-foreground" /> : <Sun className="size-4 text-muted-foreground" />}
              <span>Switch to {theme === "light" ? "dark" : "light"} theme</span>
            </CommandItem>
            <CommandItem value="help guides manual f1 how to" onSelect={() => run(onOpenHelp)}>
              <CircleHelp className="size-4 text-muted-foreground" />
              <span>Help &amp; guides (F1)</span>
            </CommandItem>
            <CommandItem value="sign out logout" onSelect={() => run(() => { logout(); toast({ title: "Signed out" }); })}>
              <LogOut className="size-4 text-muted-foreground" />
              <span>Sign out</span>
            </CommandItem>
          </CommandGroup>
        </>
      </CommandList>
    </CommandDialog>
  );
}

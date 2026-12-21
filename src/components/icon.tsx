import { Circle, Baby, BarChart3, Briefcase, CalendarDays, CalendarRange, ClipboardList, FileText, FolderKanban, Gavel, Landmark, LayoutDashboard, Library, ListChecks, MessageSquare, NotebookPen, PenLine, PieChart, RotateCcw, Scale, Settings, Target, Timer, TrendingDown, TrendingUp, Users, Wallet } from "lucide-react";
import type { LucideProps } from "lucide-react";

const ICONS: Record<string, React.ComponentType<LucideProps>> = { Baby, BarChart3, Briefcase, CalendarDays, CalendarRange, ClipboardList, FileText, FolderKanban, Gavel, Landmark, LayoutDashboard, Library, ListChecks, MessageSquare, NotebookPen, PenLine, PieChart, RotateCcw, Scale, Settings, Target, Timer, TrendingDown, TrendingUp, Users, Wallet };

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = ICONS[name] ?? Circle;
  return <C {...props} />;
}

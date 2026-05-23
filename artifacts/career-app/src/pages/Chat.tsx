import { useState, useRef, useEffect, useCallback, KeyboardEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSendChatMessage } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Send, RefreshCw, User, Trophy,
  Plus, MessageSquare, Menu, X, Trash2, Sun, Moon,
  Zap, ChevronDown, ChevronUp, FileDown,
} from "lucide-react";
import { CareerMatch, ChatMessageInputState, CollectedProfile } from "@workspace/api-client-react";
import {
  useChatSessions,
  generateSessionId,
  deriveTitle,
  ChatMessage,
  ChatSession,
} from "@/hooks/useChatSessions";

type EnrichedCareerMatch = CareerMatch & {
  common_skills?: string[];
  common_interests?: string[];
};

type DiscoveredCareer = {
  career: string;
  description: string;
  required_skills: string[];
  required_interests: string[];
  required_hobbies: string[];
  already_in_dataset?: boolean;
};

const EMPTY_COLLECTED: CollectedProfile = { skills: [], interests: [], hobbies: [] };

/* ── Theme hook ──────────────────────────────────────────────────────────────── */
function useTheme() {
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window === "undefined") return "light";
    return (localStorage.getItem("forge-theme") as "dark" | "light") ?? "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("forge-theme", theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));
  return { theme, toggleTheme };
}

/* ── Simple inline markdown renderer ────────────────────────────────────────── */
function renderMarkdown(text: string): React.ReactNode[] {
  const lines = text.split("\n");
  return lines.map((line, li) => {
    const parts: React.ReactNode[] = [];
    const regex = /(\*\*(.+?)\*\*|\*(.+?)\*)/g;
    let last = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > last) parts.push(line.slice(last, match.index));
      if (match[0].startsWith("**")) {
        parts.push(<strong key={`b-${li}-${match.index}`}>{match[2]}</strong>);
      } else {
        parts.push(<em key={`i-${li}-${match.index}`}>{match[3]}</em>);
      }
      last = match.index + match[0].length;
    }
    if (last < line.length) parts.push(line.slice(last));
    return (
      <span key={li}>
        {parts}
        {li < lines.length - 1 && <br />}
      </span>
    );
  });
}

/* ── Utilities ───────────────────────────────────────────────────────────────── */
function formatDate(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 604_800_000) return `${Math.floor(diff / 86_400_000)}d ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/* ── Hammer Forge indicator ──────────────────────────────────────────────────── */
function HammerForgeIndicator() {
  const sparks = [
    { x1: 28, y1: 33, x2: 13, y2: 18, delay: 0.265 },
    { x1: 28, y1: 33, x2: 7,  y2: 28, delay: 0.275 },
    { x1: 28, y1: 33, x2: 11, y2: 38, delay: 0.285 },
    { x1: 28, y1: 33, x2: 17, y2: 14, delay: 0.255 },
    { x1: 28, y1: 33, x2: 4,  y2: 22, delay: 0.270 },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex gap-3 max-w-[85%]"
    >
      {/* Bot avatar — transparent logo, no box */}
      <img src="/logo.png" className="w-8 h-8 object-contain flex-shrink-0" alt="PF" />

      <div className="bg-white dark:bg-card border border-border/40 rounded-2xl rounded-tl-sm px-4 py-2.5 shadow-sm flex items-center gap-4 h-[54px]">

        {/* Hammer + Anvil SVG — matches reference silhouette */}
        <div className="w-[68px] h-[52px] flex-shrink-0">
          <svg viewBox="0 0 100 76" className="w-full h-full" fill="none">

            {/* ── ANVIL (static black silhouette) ── */}
            {/* Horn – left tapered point */}
            <path d="M4,44 L4,35 L8,30 L18,30 L18,44 Z" className="fill-foreground/80" />
            {/* Top flat plate */}
            <rect x="18" y="26" width="68" height="18" rx="1" className="fill-foreground/80" />
            {/* Body – curves in sharply on sides, widens at base */}
            <path d="M20,44 Q10,58 12,68 L88,68 Q90,58 80,44 Z" className="fill-foreground/80" />
            {/* Pedestal base */}
            <rect x="32" y="68" width="36" height="8" rx="1" className="fill-foreground/80" />

            {/* ── HAMMER (animated — rotates around upper-right handle end) ── */}
            <motion.g
              style={{ transformOrigin: "90px 14px" }}
              animate={{ rotate: [-24, 7, -24] }}
              transition={{ duration: 0.50, repeat: Infinity, ease: [0.42, 0, 0.18, 1.0], times: [0, 0.56, 1] }}
            >
              {/* Handle — thick line from pivot (90,14) to head area */}
              <rect
                x="44" y="9" width="6.5" height="38" rx="3"
                transform="rotate(-45 47 28)"
                className="fill-foreground/75"
              />
              {/* Hammer head — rectangular block */}
              <rect
                x="20" y="16" width="26" height="14" rx="2.5"
                transform="rotate(-45 33 23)"
                className="fill-foreground"
              />
            </motion.g>

            {/* ── SPARKS (radiate at impact timing) ── */}
            {sparks.map((s, i) => (
              <motion.line
                key={i}
                x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2}
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: [0, 1, 0], opacity: [0, 1, 0] }}
                transition={{ duration: 0.28, repeat: Infinity, delay: s.delay, ease: "easeOut" }}
              />
            ))}
          </svg>
        </div>

        {/* Label */}
        <motion.span
          animate={{ opacity: [0.50, 1, 0.50] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
          className="text-[11.5px] font-bold tracking-widest text-primary/70 forge-title select-none"
        >
          FORGING
        </motion.span>
      </div>
    </motion.div>
  );
}

/* ── Sidebar ─────────────────────────────────────────────────────────────────── */
interface SidebarProps {
  sessions: ChatSession[];
  activeId: string;
  onNewChat: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onClose?: () => void;
}

function Sidebar({ sessions, activeId, onNewChat, onSelect, onDelete, onClose }: SidebarProps) {
  return (
    <div className="flex flex-col h-full sidebar-bg dark:bg-[#010e1f] border-r border-border/30 w-64 flex-shrink-0">

      {/* Logo */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-border/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src="/logo.png" className="w-7 h-7 object-contain flex-shrink-0" alt="Project Forge" />
          <span className="forge-title font-black text-[10.5px] text-foreground tracking-widest truncate">
            PROJECT FORGE
          </span>
        </div>
        {onClose && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-muted-foreground hover:text-foreground"
            onClick={onClose}
          >
            <X className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>

      {/* New Chat */}
      <div className="px-4 pt-4 pb-2">
        <button
          onClick={onNewChat}
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl gradient-blue text-white text-xs font-semibold shadow-md hover:opacity-90 active:opacity-80 transition-opacity"
        >
          <Plus className="w-3.5 h-3.5" />
          New Session
        </button>
      </div>

      {/* Sessions */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
        {sessions.length === 0 && (
          <p className="text-[11px] text-muted-foreground text-center mt-10 px-4 leading-relaxed">
            Your sessions will appear here
          </p>
        )}
        {sessions.map((session) => {
          const isActive = session.id === activeId;
          const title = deriveTitle(session);
          const topCareer = session.predictions?.[0]?.career;
          return (
            <div
              key={session.id}
              className={`group relative flex items-start gap-2.5 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-150 ${
                isActive
                  ? "bg-primary/8 dark:bg-primary/15 shadow-sm"
                  : "hover:bg-black/4 dark:hover:bg-white/4"
              }`}
              onClick={() => onSelect(session.id)}
            >
              {isActive && (
                <div className="absolute left-0 top-2.5 bottom-2.5 w-0.5 rounded-full gradient-blue" />
              )}
              <MessageSquare className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${isActive ? "text-primary" : "text-muted-foreground/60"}`} />
              <div className="flex-1 min-w-0">
                <p className={`text-[12px] font-medium truncate leading-snug ${isActive ? "text-foreground" : "text-foreground/70"}`}>
                  {title}
                </p>
                <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                  {topCareer ? `↳ ${topCareer}` : formatDate(session.updatedAt)}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-5 w-5 opacity-0 group-hover:opacity-100 flex-shrink-0 text-muted-foreground hover:text-red-400 transition-opacity"
                onClick={(e) => { e.stopPropagation(); onDelete(session.id); }}
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          );
        })}
      </div>

      {/* Footer stats */}
      <div className="px-5 py-4 border-t border-border/20">
        <p className="text-[10px] text-muted-foreground/50 font-medium tracking-wide">
          1,300 profiles · 50 career paths
        </p>
      </div>
    </div>
  );
}

/* ── PDF Export ──────────────────────────────────────────────────────────────── */
async function exportCareerPDF(
  predictions: EnrichedCareerMatch[],
  collected: CollectedProfile,
  discoveredCareers: DiscoveredCareer[]
) {
  const { default: jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const PW = 210, PH = 297, ML = 18, MR = 18, CW = PW - ML - MR;
  let y = 0;

  const tc = (r: number, g: number, b: number) => doc.setTextColor(r, g, b);
  const fc = (r: number, g: number, b: number) => doc.setFillColor(r, g, b);
  const dc = (r: number, g: number, b: number) => doc.setDrawColor(r, g, b);

  // === HEADER ===
  fc(10, 77, 146); doc.rect(0, 0, PW, 38, "F");
  tc(255, 255, 255);
  doc.setFont("helvetica", "bold"); doc.setFontSize(22);
  doc.text("PROJECT FORGE", ML, 18);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
  doc.text("Future Occupation & Role Guidance Engine", ML, 25);
  doc.setFontSize(7); tc(190, 210, 240);
  doc.text(
    `Career Analysis Report  ·  ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`,
    ML, 32
  );
  y = 50;

  const sectionHeader = (title: string, rgb: [number, number, number] = [10, 77, 146]) => {
    fc(...rgb); doc.rect(ML, y, 3.5, 10, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(11);
    tc(15, 23, 42); doc.text(title, ML + 8, y + 7.5);
    y += 17;
  };

  // === PROFILE ===
  sectionHeader("YOUR PROFILE");
  const profileRows: [string, string[]][] = [
    ["SKILLS", collected.skills],
    ["INTERESTS", collected.interests],
    ["HOBBIES", collected.hobbies],
  ];
  profileRows.forEach(([label, items]) => {
    if (!items.length) return;
    doc.setFont("helvetica", "bold"); doc.setFontSize(7); tc(107, 114, 128);
    doc.text(label, ML, y + 0.5);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); tc(15, 23, 42);
    const lines = doc.splitTextToSize(items.join(", "), CW - 26);
    doc.text(lines, ML + 26, y);
    y += lines.length * 5.2 + 4;
  });
  y += 5;

  // === CAREER MATCHES ===
  dc(220, 226, 234); doc.line(ML, y, PW - MR, y); y += 10;
  sectionHeader("TOP CAREER MATCHES");

  predictions.slice(0, 5).forEach((match, i) => {
    const isTop = i === 0;
    if (isTop) {
      fc(245, 249, 255); doc.rect(ML, y - 2, CW, 24, "F");
      fc(10, 77, 146); doc.rect(ML, y - 2, 2, 24, "F");
    }
    doc.setFont("helvetica", "bold"); doc.setFontSize(isTop ? 10 : 9);
    if (isTop) { tc(10, 77, 146); doc.text("★", ML + 4, y + 7); }
    else { tc(160, 170, 185); doc.text(`${i + 1}`, ML + 4, y + 7); }

    doc.setFont("helvetica", isTop ? "bold" : "normal");
    doc.setFontSize(isTop ? 11 : 10); tc(15, 23, 42);
    doc.text(match.career, ML + 12, y + 7);

    doc.setFont("helvetica", "bold"); doc.setFontSize(isTop ? 11 : 10);
    tc(isTop ? 10 : 107, isTop ? 77 : 114, isTop ? 146 : 128);
    doc.text(`${match.match_percentage}%`, PW - MR - 2, y + 7, { align: "right" });

    const bx = ML + 12, bw = CW - 20, bh = 2, by = y + 11;
    fc(220, 226, 234); doc.rect(bx, by, bw, bh, "F");
    fc(isTop ? 10 : 59, isTop ? 77 : 130, isTop ? 146 : 246);
    doc.rect(bx, by, bw * (match.match_percentage / 100), bh, "F");

    if (match.common_skills?.length) {
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); tc(107, 114, 128);
      doc.text(match.common_skills.slice(0, 5).join("  ·  "), ML + 12, y + 17);
    }
    y += isTop ? 28 : 22;
  });
  y += 4;

  // === WHAT TO MASTER ===
  const top = predictions[0];
  if (top && (top.common_skills?.length || top.common_interests?.length)) {
    dc(220, 226, 234); doc.line(ML, y, PW - MR, y); y += 10;
    sectionHeader(`WHAT TO MASTER — ${top.career.toUpperCase()}`);

    const masterRows: [string, string[]][] = [
      ["KEY SKILLS", top.common_skills ?? []],
      ["INTERESTS", top.common_interests ?? []],
      ["YOUR PROFILE", [...collected.skills.slice(0, 4), ...collected.interests.slice(0, 3)]],
    ];
    masterRows.forEach(([label, items]) => {
      if (!items.length) return;
      doc.setFont("helvetica", "bold"); doc.setFontSize(7); tc(107, 114, 128);
      doc.text(label, ML, y + 0.5);
      doc.setFont("helvetica", "normal"); doc.setFontSize(9); tc(15, 23, 42);
      const lines = doc.splitTextToSize(items.join(", "), CW - 30);
      doc.text(lines, ML + 30, y);
      y += lines.length * 5.2 + 5;
    });
    doc.setFont("helvetica", "italic"); doc.setFontSize(7.5); tc(160, 170, 185);
    doc.text(`Based on ${top.profile_count} matching profiles in the PROJECT FORGE dataset`, ML, y);
    y += 10;
  }

  // === AI DISCOVERIES ===
  if (discoveredCareers.length > 0 && y < PH - 55) {
    dc(220, 226, 234); doc.line(ML, y, PW - MR, y); y += 10;
    sectionHeader("AI DISCOVERIES", [109, 40, 217]);
    discoveredCareers.slice(0, 3).forEach((dc2) => {
      if (y > PH - 42) return;
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); tc(109, 40, 217);
      doc.text(dc2.career, ML, y); y += 6;
      if (dc2.description) {
        doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); tc(15, 23, 42);
        const lines = doc.splitTextToSize(dc2.description, CW);
        doc.text(lines, ML, y); y += lines.length * 4.5 + 3;
      }
      if (dc2.required_skills?.length) {
        doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); tc(107, 114, 128);
        doc.text("Skills: " + dc2.required_skills.slice(0, 5).join(", "), ML, y); y += 6;
      }
      y += 4;
    });
  }

  // === FOOTER ===
  fc(15, 23, 42); doc.rect(0, PH - 14, PW, 14, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(7); tc(255, 255, 255);
  doc.text("PROJECT FORGE  ·  Future Occupation & Role Guidance Engine", ML, PH - 5);
  doc.setFont("helvetica", "normal"); tc(140, 150, 165);
  doc.text(`1,300+ profiles  ·  151 career paths  ·  ${new Date().getFullYear()}`, PW - MR, PH - 5, { align: "right" });

  doc.save("project-forge-career-analysis.pdf");
}

/* ── Main Chat page ──────────────────────────────────────────────────────────── */
export default function Chat() {
  const { theme, toggleTheme } = useTheme();
  const { sessions, upsertSession, deleteSession } = useChatSessions();
  const [activeSessionId, setActiveSessionId] = useState<string>(() => generateSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [chatState, setChatState] = useState<ChatMessageInputState>("greeting");
  const [collected, setCollected] = useState<CollectedProfile>(EMPTY_COLLECTED);
  const [predictions, setPredictions] = useState<EnrichedCareerMatch[] | null>(null);
  const [discoveredCareers, setDiscoveredCareers] = useState<DiscoveredCareer[]>([]);
  const [discoveredOpen, setDiscoveredOpen] = useState(true);
  const [hasStarted, setHasStarted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [isReadOnly, setIsReadOnly] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const sendMessageMutation = useSendChatMessage();

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, sendMessageMutation.isPending, scrollToBottom]);

  useEffect(() => {
    if (!hasStarted) return;
    const session: ChatSession = {
      id: activeSessionId,
      title: deriveTitle({ id: activeSessionId, title: "", createdAt: "", updatedAt: "", messages, collected, predictions, state: chatState }),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages, collected, predictions, state: chatState,
    };
    upsertSession(session);
  }, [messages, collected, predictions, chatState]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!hasStarted && !isReadOnly) {
      setHasStarted(true);
      sendMessageMutation.mutate(
        { data: { message: "", state: "greeting", collected, sessionId: activeSessionId } },
        {
          onSuccess: (data) => {
            const botMsg: ChatMessage = {
              id: Date.now().toString(),
              role: "bot",
              content: data.response,
              timestamp: new Date().toISOString(),
            };
            setMessages([botMsg]);
            setChatState(data.state as ChatMessageInputState);
            setCollected(data.collected);
          },
        }
      );
    }
  }, [hasStarted, isReadOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSendMessage = useCallback(() => {
    if (!inputValue.trim() || sendMessageMutation.isPending || chatState === "done" || isReadOnly) return;
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: inputValue.trim(),
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    sendMessageMutation.mutate(
      { data: { message: userMsg.content, state: chatState, collected, sessionId: activeSessionId } },
      {
        onSuccess: (data) => {
          const botMsg: ChatMessage = {
            id: (Date.now() + 1).toString(),
            role: "bot",
            content: data.response,
            timestamp: new Date().toISOString(),
          };
          setMessages((prev) => [...prev, botMsg]);
          setChatState(data.state as ChatMessageInputState);
          setCollected(data.collected);
          if (data.predictions) setPredictions(data.predictions as EnrichedCareerMatch[]);
          if ((data as any).discovered_careers?.length) {
            setDiscoveredCareers((data as any).discovered_careers as DiscoveredCareer[]);
          }
        },
      }
    );
  }, [inputValue, sendMessageMutation, chatState, collected, isReadOnly]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendMessage(); }
  }, [handleSendMessage]);

  const startNewChat = useCallback(() => {
    const newId = generateSessionId();
    setActiveSessionId(newId);
    setMessages([]);
    setChatState("greeting");
    setCollected(EMPTY_COLLECTED);
    setPredictions(null);
    setDiscoveredCareers([]);
    setHasStarted(false);
    setIsReadOnly(false);
    setSidebarOpen(false);
  }, []);

  const loadSession = useCallback((id: string) => {
    const session = sessions.find((s) => s.id === id);
    if (!session) return;
    setActiveSessionId(id);
    setMessages(session.messages);
    setChatState(session.state);
    setCollected(session.collected);
    setPredictions(session.predictions as EnrichedCareerMatch[] | null);
    setHasStarted(true);
    setIsReadOnly(true);
    setSidebarOpen(false);
  }, [sessions]);

  const handleDeleteSession = useCallback((id: string) => {
    deleteSession(id);
    if (id === activeSessionId) startNewChat();
  }, [deleteSession, activeSessionId, startNewChat]);

  return (
    <div className="flex h-[100dvh] bg-background text-foreground overflow-hidden">

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-30 md:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.div
              initial={{ x: -264 }} animate={{ x: 0 }} exit={{ x: -264 }}
              transition={{ type: "spring", damping: 32, stiffness: 320 }}
              className="fixed left-0 top-0 bottom-0 z-40 md:hidden shadow-2xl"
            >
              <Sidebar sessions={sessions} activeId={activeSessionId}
                onNewChat={startNewChat} onSelect={loadSession}
                onDelete={handleDeleteSession} onClose={() => setSidebarOpen(false)}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Desktop sidebar — animated slide */}
      <AnimatePresence initial={false}>
        {desktopSidebarOpen && (
          <motion.div
            key="desktop-sidebar"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 280 }}
            className="hidden md:flex flex-shrink-0 overflow-hidden"
          >
            <Sidebar sessions={sessions} activeId={activeSessionId}
              onNewChat={startNewChat} onSelect={loadSession} onDelete={handleDeleteSession}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main area */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* ── Header ── */}
        <header className="flex-none bg-white/80 dark:bg-card/60 backdrop-blur-md border-b border-border/25 z-10 px-5 py-3.5 shadow-[0_1px_12px_rgba(10,77,146,0.06)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* Mobile toggle */}
              <button
                className="md:hidden h-8 w-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu className="w-4 h-4" />
              </button>

              {/* Desktop toggle */}
              <button
                className="hidden md:flex h-8 w-8 items-center justify-center rounded-lg border border-border/40 bg-white/60 dark:bg-card/60 text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all"
                onClick={() => setDesktopSidebarOpen((v) => !v)}
                title={desktopSidebarOpen ? "Hide sidebar" : "Show sidebar"}
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3">
                <img src="/logo.png" className="w-8 h-8 object-contain flex-shrink-0" alt="Project Forge" />
                <div>
                  <div className="flex items-baseline gap-1.5 leading-none">
                    <span className="forge-title font-black text-[12.5px] tracking-widest text-foreground">
                      PROJECT FORGE
                    </span>
                    <span className="text-primary font-bold text-sm leading-none">·</span>
                    <span className="text-[10px] font-medium text-muted-foreground tracking-wide hidden sm:inline">
                      Future Occupation &amp; Role Guidance Engine
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isReadOnly && (
                <span className="hidden sm:inline text-[11px] text-primary/70 bg-primary/6 border border-primary/15 px-2.5 py-1 rounded-full font-medium">
                  Viewing past session
                </span>
              )}

              <button
                onClick={toggleTheme}
                className="h-8 w-8 flex items-center justify-center rounded-lg border border-border/40 bg-white/60 dark:bg-card/60 text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all"
                title={theme === "dark" ? "Light mode" : "Dark mode"}
              >
                {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>

              <button
                onClick={startNewChat}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border/40 bg-white/60 dark:bg-card/60 text-muted-foreground hover:text-foreground hover:border-primary/30 text-xs font-medium transition-all"
              >
                <Plus className="w-3 h-3" />
                New
              </button>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">

          {/* ── Chat area ── */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 space-y-4">
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className={`flex gap-3 ${msg.role === "user" ? "ml-auto flex-row-reverse max-w-[78%]" : "max-w-[82%]"}`}
                  >
                    {/* Avatar */}
                    {msg.role === "user" ? (
                      <Avatar className="w-8 h-8 flex-shrink-0 shadow-sm border-0 overflow-hidden">
                        <AvatarFallback className="gradient-blue">
                          <User className="w-3.5 h-3.5 text-white" />
                        </AvatarFallback>
                      </Avatar>
                    ) : (
                      <img src="/logo.png" className="w-8 h-8 object-contain flex-shrink-0" alt="PF" />
                    )}

                    {/* Bubble */}
                    <div className={`rounded-2xl px-4 py-3.5 shadow-sm ${
                      msg.role === "user"
                        ? "gradient-blue text-white rounded-tr-sm text-[14px] leading-[1.6] tracking-[-0.01em]"
                        : "bg-white dark:bg-card text-foreground border border-border/30 rounded-tl-sm text-[14px] leading-[1.7] tracking-[-0.005em]"
                    }`}>
                      <p className="whitespace-pre-wrap">{renderMarkdown(msg.content)}</p>
                    </div>
                  </motion.div>
                ))}
                {sendMessageMutation.isPending && <HammerForgeIndicator key="typing" />}
              </AnimatePresence>
              <div ref={messagesEndRef} className="h-2" />
            </div>

            {/* ── Input ── */}
            <div className="flex-none px-4 py-4 md:px-8 bg-background/70 backdrop-blur-md border-t border-border/20">
              {isReadOnly ? (
                <div className="flex justify-center">
                  <button
                    onClick={startNewChat}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-full gradient-blue text-white text-sm font-semibold shadow-lg hover:opacity-90 transition-opacity"
                  >
                    <Plus className="w-4 h-4" />
                    Start New Session
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2.5 max-w-3xl mx-auto">
                    <div className="flex-1 relative">
                      <Input
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={chatState === "done" ? "Start a new session to continue…" : "Type your response…"}
                        disabled={sendMessageMutation.isPending}
                        className="bg-white dark:bg-card border-border/30 focus-visible:ring-primary/20 focus-visible:border-primary/45 text-[14px] leading-[1.5] tracking-[-0.01em] h-12 rounded-xl pl-4 pr-4 shadow-sm placeholder:text-muted-foreground/40 transition-colors"
                        autoFocus
                      />
                    </div>
                    <button
                      onClick={handleSendMessage}
                      disabled={!inputValue.trim() || sendMessageMutation.isPending}
                      className="h-11 w-11 rounded-xl gradient-blue text-white flex items-center justify-center shadow-md hover:opacity-90 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex-shrink-0"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                  {chatState === "done" && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-3 flex justify-center"
                    >
                      <button
                        onClick={startNewChat}
                        className="flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-border/40 text-muted-foreground hover:text-foreground text-xs font-medium transition-colors hover:border-primary/30"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Start Over
                      </button>
                    </motion.div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* ── Results panel ── */}
          <AnimatePresence>
            {predictions && predictions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, x: 60, width: 0 }}
                animate={{ opacity: 1, x: 0, width: "100%", maxWidth: "360px" }}
                exit={{ opacity: 0, x: 60, width: 0 }}
                transition={{ type: "spring", damping: 28, stiffness: 220 }}
                className="flex-none bg-white dark:bg-card border-l border-border/25 overflow-y-auto shadow-[−4px_0_24px_rgba(10,77,146,0.07)] z-10"
              >
                <div className="p-5 space-y-4">

                  {/* Panel header */}
                  <div className="pb-3 border-b border-border/20">
                    <div className="flex items-center gap-2 mb-0.5">
                      <div className="w-6 h-6 rounded-lg flex items-center justify-center gradient-blue shadow-sm">
                        <Trophy className="w-3 h-3 text-white" />
                      </div>
                      <h2 className="text-sm font-bold tracking-tight text-foreground">Career Matches</h2>
                    </div>
                    <p className="text-[10px] text-muted-foreground/60 forge-title tracking-wider pl-8">
                      PROJECT FORGE · 1,300 profiles · 50 careers
                    </p>
                  </div>

                  <div className="space-y-3">
                    {predictions.map((match, index) => {
                      const isTop = index === 0;
                      const commonSkills = (match as EnrichedCareerMatch).common_skills?.slice(0, 3) ?? [];
                      const commonInterests = (match as EnrichedCareerMatch).common_interests?.slice(0, 2) ?? [];
                      return (
                        <motion.div
                          key={match.career}
                          initial={{ opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.08 + 0.15, duration: 0.35 }}
                          className={`relative rounded-2xl border p-4 transition-shadow ${
                            isTop
                              ? "border-primary/25 shadow-[0_2px_20px_rgba(10,77,146,0.1)] bg-gradient-to-br from-white to-blue-50/60 dark:from-card dark:to-primary/5"
                              : "border-border/25 bg-white dark:bg-card/60 hover:border-border/50"
                          }`}
                        >
                          {isTop && (
                            <div className="absolute -top-2.5 right-3">
                              <span className="gradient-blue text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1">
                                <Trophy className="w-2.5 h-2.5" /> Top Match
                              </span>
                            </div>
                          )}

                          <div className="flex justify-between items-start mb-2.5">
                            <h3 className={`font-semibold leading-snug ${isTop ? "text-sm text-foreground" : "text-xs text-foreground/85"}`}>
                              {match.career}
                            </h3>
                            <span className={`font-bold text-sm ml-2 tabular-nums ${isTop ? "text-primary" : "text-muted-foreground"}`}>
                              {match.match_percentage}%
                            </span>
                          </div>

                          {/* Match bar */}
                          <div className="h-1 w-full bg-muted/60 rounded-full overflow-hidden mb-3">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${match.match_percentage}%` }}
                              transition={{ duration: 1, delay: index * 0.08 + 0.35, ease: "easeOut" }}
                              className={`h-full rounded-full ${isTop ? "gradient-blue shadow-[0_0_6px_rgba(10,77,146,0.4)]" : "bg-primary/40"}`}
                            />
                          </div>

                          {(commonSkills.length > 0 || commonInterests.length > 0) && (
                            <div className="space-y-1">
                              {commonSkills.length > 0 && (
                                <p className="text-[11px] text-muted-foreground">
                                  <span className="font-medium text-foreground/60">Skills:</span>{" "}
                                  {commonSkills.join(", ")}
                                </p>
                              )}
                              {commonInterests.length > 0 && (
                                <p className="text-[11px] text-muted-foreground">
                                  <span className="font-medium text-foreground/60">Interests:</span>{" "}
                                  {commonInterests.join(", ")}
                                </p>
                              )}
                            </div>
                          )}

                          <p className="text-[10px] text-muted-foreground/50 mt-2">
                            From {match.profile_count} matching profiles
                          </p>
                        </motion.div>
                      );
                    })}
                  </div>

                  {/* ── AI Discoveries section ── */}
                  <AnimatePresence>
                    {discoveredCareers.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5, duration: 0.4 }}
                        className="mt-5"
                      >
                        {/* Section header */}
                        <button
                          onClick={() => setDiscoveredOpen((v) => !v)}
                          className="w-full flex items-center justify-between pb-3 border-b border-border/20 group"
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-lg flex items-center justify-center bg-gradient-to-br from-violet-500 to-teal-500 shadow-sm">
                              <Zap className="w-3 h-3 text-white" />
                            </div>
                            <div className="text-left">
                              <h2 className="text-sm font-bold tracking-tight text-foreground">AI Discoveries</h2>
                              <p className="text-[10px] text-muted-foreground/60 forge-title tracking-wider">
                                NOVEL · EMERGING · NICHE
                              </p>
                            </div>
                          </div>
                          <span className="text-muted-foreground/50 group-hover:text-muted-foreground transition-colors">
                            {discoveredOpen
                              ? <ChevronUp className="w-4 h-4" />
                              : <ChevronDown className="w-4 h-4" />
                            }
                          </span>
                        </button>

                        <AnimatePresence>
                          {discoveredOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.28, ease: "easeInOut" }}
                              className="overflow-hidden"
                            >
                              <div className="space-y-3 pt-3">
                                {discoveredCareers.map((dc, idx) => (
                                  <motion.div
                                    key={dc.career}
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: idx * 0.1 + 0.1, duration: 0.3 }}
                                    className="relative rounded-2xl border border-violet-200/50 dark:border-violet-800/30 bg-gradient-to-br from-white to-violet-50/40 dark:from-card dark:to-violet-900/10 p-4"
                                  >
                                    {/* AI Discovery badge */}
                                    <div className="absolute -top-2.5 right-3">
                                      <span className="text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1 bg-gradient-to-r from-violet-500 to-teal-500">
                                        <Zap className="w-2.5 h-2.5" /> AI Discovery
                                      </span>
                                    </div>

                                    <h3 className="text-sm font-semibold text-foreground leading-snug mb-1.5 pr-2">
                                      {dc.career}
                                    </h3>

                                    {dc.description && (
                                      <p className="text-[11.5px] text-muted-foreground leading-relaxed mb-3">
                                        {dc.description}
                                      </p>
                                    )}

                                    {dc.required_skills?.length > 0 && (
                                      <div className="flex flex-wrap gap-1 mb-2">
                                        {dc.required_skills.slice(0, 4).map((sk) => (
                                          <span
                                            key={sk}
                                            className="text-[10px] px-2 py-0.5 rounded-full bg-violet-100/80 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 font-medium border border-violet-200/50 dark:border-violet-700/30"
                                          >
                                            {sk}
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                    <p className="text-[10px] font-medium flex items-center gap-1 mt-1 text-teal-600/70 dark:text-teal-400/60">
                                      <span className={`inline-block w-1.5 h-1.5 rounded-full ${dc.already_in_dataset ? "bg-amber-400/70" : "bg-teal-500/60"}`} />
                                      {dc.already_in_dataset ? "Already in dataset" : "Added to dataset"}
                                    </p>
                                  </motion.div>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* ── Export PDF button ── */}
                  <div className="pt-2 border-t border-border/20">
                    <button
                      onClick={() => exportCareerPDF(predictions!, collected, discoveredCareers)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl gradient-blue text-white text-xs font-bold tracking-wide shadow-md hover:opacity-90 active:scale-[0.98] transition-all"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Save &amp; Export PDF
                    </button>
                    <p className="text-[9.5px] text-muted-foreground/40 text-center mt-1.5 forge-title tracking-wide">
                      PROFILE · MATCHES · EXPERTISE · AI DISCOVERIES
                    </p>
                  </div>

                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

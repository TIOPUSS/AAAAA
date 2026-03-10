import { useQuery } from "@tanstack/react-query";
import type { DashboardMetrics, JobsByStatusResponse, JobsByCompanyResponse, JobsSLAResponse } from "@shared/schema";
import { useState, useEffect, useCallback, useRef } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Monitor, Pause, Play, Sun, Moon, TrendingUp, Users, Briefcase, Target, Award, BarChart3, PieChart, Zap, Clock, CheckCircle2, XCircle, ArrowUpRight, ArrowDownRight, Activity } from "lucide-react";

const REFRESH   = 15_000;
const PAGE_DUR  = 22_000;
const PAGES     = 5;

const PAL = ["#3b82f6","#8b5cf6","#06b6d4","#10b981","#f59e0b","#ef4444","#ec4899","#6366f1","#14b8a6","#f97316","#84cc16","#a855f7"];
const GRAD = ["linear-gradient(135deg,#3b82f6,#1d4ed8)","linear-gradient(135deg,#8b5cf6,#6d28d9)","linear-gradient(135deg,#06b6d4,#0891b2)","linear-gradient(135deg,#10b981,#059669)","linear-gradient(135deg,#f59e0b,#d97706)","linear-gradient(135deg,#ef4444,#dc2626)"];

const STC: Record<string, string> = {
  "Em Recrutamento":"#3b82f6","Em Documentação":"#6366f1","Documentação":"#6366f1",
  "Aberto":"#60a5fa","Nova Vaga":"#8b5cf6","Aprovada":"#10b981","Em DP":"#f59e0b",
  "Em Admissão":"#06b6d4","Cancelada":"#ef4444","Cancelado":"#ef4444","Concluída":"#22c55e",
  "Reprovada":"#dc2626","Fechada":"#6b7280","Admissão concluída":"#22c55e",
  "Com DP em admissão":"#f59e0b","Aguardando assinar contrato":"#06b6d4",
  "Ambientação contrato assinado":"#10b981","Enviado Admissão":"#06b6d4","Delimitada":"#a855f7",
};

type T = {
  bg:string; bg2:string; panel:string; panelHover:string; border:string; text:string; sec:string; muted:string;
  accent:string; track:string; div:string; glow:string; card:string;
};

const DARK: T = { bg:"#050d1a", bg2:"#0a1628", panel:"rgba(255,255,255,0.04)", panelHover:"rgba(255,255,255,0.07)", border:"rgba(255,255,255,0.06)", text:"#f1f5f9", sec:"#94a3b8", muted:"#3d5a80", accent:"#3b82f6", track:"rgba(255,255,255,0.06)", div:"rgba(255,255,255,0.06)", glow:"rgba(59,130,246,0.15)", card:"rgba(255,255,255,0.03)" };
const LITE: T = { bg:"#f0f4f8", bg2:"#e8edf3", panel:"#ffffff", panelHover:"#f8fafc", border:"#e2e8f0", text:"#0f172a", sec:"#475569", muted:"#94a3b8", accent:"#2563eb", track:"#e2e8f0", div:"#e2e8f0", glow:"rgba(37,99,235,0.08)", card:"#f8fafc" };

function useCount(target: number) {
  const [v, setV] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const start = prev.current, diff = target - start;
    if (!diff) return;
    const t0 = performance.now();
    const go = (now: number) => {
      const p = Math.min((now - t0) / 1200, 1);
      const ease = 1 - Math.pow(1 - p, 4);
      setV(Math.round(start + diff * ease));
      if (p < 1) requestAnimationFrame(go); else prev.current = target;
    };
    requestAnimationFrame(go);
  }, [target]);
  return v;
}

function useAnimatedPct(target: number) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    const go = (now: number) => {
      const p = Math.min((now - t0) / 1500, 1);
      setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  }, [target]);
  return v;
}

let ringId = 0;
function Ring({ pct, color, label, size = 180, icon: Icon, sub }: { pct:number; color:string; label:string; size?:number; icon?:any; sub?:string }) {
  const uid = useRef(`ring-${++ringId}`).current;
  const r = size * 0.38, c = 2 * Math.PI * r;
  const animPct = useAnimatedPct(pct);
  const offset = c - (animPct / 100) * c;
  const col = color === "sla" ? (pct >= 80 ? "#10b981" : pct >= 60 ? "#f59e0b" : "#ef4444") : color;
  const cx = size / 2, cy = size / 2;
  const sw = size * 0.075;
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:"0.8vh" }}>
      <div style={{ position:"relative" }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <defs>
            <filter id={`glow-${uid}`}>
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <linearGradient id={`grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={col} />
              <stop offset="100%" stopColor={`${col}99`} />
            </linearGradient>
          </defs>
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={`${col}15`} strokeWidth={sw + 2} />
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={`url(#grad-${uid})`} strokeWidth={sw} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={offset}
            transform={`rotate(-90 ${cx} ${cy})`}
            filter={`url(#glow-${uid})`}
            style={{ transition:"stroke-dashoffset 1.8s cubic-bezier(.4,0,.2,1)" }} />
          <text x={cx} y={cy - size * 0.02} textAnchor="middle" fill={col}
            fontSize={size * 0.22} fontWeight="900" fontFamily="Inter,system-ui,sans-serif"
            style={{ filter:`drop-shadow(0 0 8px ${col}40)` }}>{Math.round(animPct)}</text>
          <text x={cx} y={cy + size * 0.12} textAnchor="middle" fill={`${col}99`}
            fontSize={size * 0.09} fontWeight="700" fontFamily="Inter,system-ui,sans-serif">%</text>
        </svg>
      </div>
      <div style={{ display:"flex", alignItems:"center", gap:"0.3vw" }}>
        {Icon && <Icon size={14} style={{ color: col, opacity: 0.8 }} />}
        <span style={{ fontSize:"clamp(11px,1.3vh,16px)", fontWeight:800, letterSpacing:"0.08em", textTransform:"uppercase", color: col }}>{label}</span>
      </div>
      {sub && <div style={{ fontSize:"clamp(10px,1.1vh,13px)", fontWeight:500, opacity:0.6 }}>{sub}</div>}
    </div>
  );
}

function MetricCard({ val, label, color, icon: Icon, trend, t, gradient }: { val:number; label:string; color:string; icon:any; trend?:number; t:T; gradient?:string }) {
  const n = useCount(val);
  return (
    <div style={{ 
      background: gradient || t.panel, 
      border: gradient ? "none" : `1px solid ${t.border}`, 
      borderRadius: 24, 
      padding: "2.2vh 1.6vw", 
      position: "relative", 
      overflow: "hidden",
      display: "flex", 
      flexDirection: "column", 
      gap: "0.8vh",
      boxShadow: gradient ? `0 8px 32px ${color}30, 0 0 0 1px ${color}20` : `0 2px 12px ${color}08`
    }}>
      <div style={{ position:"absolute", top:-30, right:-30, width:"8vw", height:"8vw", borderRadius:"50%", background: gradient ? "rgba(255,255,255,0.08)" : `${color}08` }} />
      <div style={{ position:"absolute", bottom:-20, left:-20, width:"5vw", height:"5vw", borderRadius:"50%", background: gradient ? "rgba(255,255,255,0.05)" : `${color}05` }} />
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <div style={{ 
          width:"3.8vh", height:"3.8vh", borderRadius:14, 
          background: gradient ? "rgba(255,255,255,0.15)" : `${color}15`, 
          display:"flex", alignItems:"center", justifyContent:"center",
          boxShadow: `0 0 12px ${gradient ? "rgba(255,255,255,0.1)" : `${color}20`}`
        }}>
          <Icon size={18} color={gradient ? "#fff" : color} />
        </div>
        {trend !== undefined && (
          <div style={{ 
            display:"flex", alignItems:"center", gap:"2px", 
            fontSize:"clamp(9px,1vh,12px)", fontWeight:700,
            color: gradient ? "rgba(255,255,255,0.9)" : (trend >= 0 ? "#10b981" : "#ef4444"),
            background: gradient ? "rgba(255,255,255,0.1)" : (trend >= 0 ? "#10b98115" : "#ef444415"),
            padding:"0.3vh 0.5vw", borderRadius:20
          }}>
            {trend >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <div style={{ fontSize:"clamp(32px,5.5vh,72px)", fontWeight:900, color: gradient ? "#fff" : color, lineHeight:1, fontVariantNumeric:"tabular-nums", letterSpacing:"-0.03em", textShadow: gradient ? `0 2px 16px ${color}50` : "none" }}>
        {n.toLocaleString("pt-BR")}
      </div>
      <div style={{ fontSize:"clamp(10px,1.15vh,14px)", fontWeight:700, color: gradient ? "rgba(255,255,255,0.75)" : t.muted, textTransform:"uppercase", letterSpacing:"0.1em" }}>{label}</div>
    </div>
  );
}

function AnimBar({ label, val, max, color, pct, rank, t, delay = 0 }: { label:string; val:number; max:number; color:string; pct?:number; rank?:number; t:T; delay?:number }) {
  const w = useAnimatedPct(max > 0 ? (val / max) * 100 : 0);
  return (
    <div style={{ display:"flex", alignItems:"center", gap:"0.7vw", animationDelay:`${delay}ms` }}>
      {rank !== undefined && (
        <div style={{ 
          width:"2.2vw", height:"2.2vw", borderRadius:10, 
          display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:"clamp(10px,1.2vh,14px)", fontWeight:900, flexShrink:0,
          background: rank < 3 ? `${color}18` : "transparent",
          color: rank < 3 ? color : t.muted,
          border: rank < 3 ? `1px solid ${color}30` : "none"
        }}>
          {rank < 3 ? ["🥇","🥈","🥉"][rank] : `${rank+1}`}
        </div>
      )}
      <div style={{ width:"28%", textAlign:"right", fontSize:"clamp(10px,1.3vh,15px)", color:t.sec, fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", flexShrink:0 }}>
        {label}
      </div>
      <div style={{ flex:1, height:"clamp(20px,2.8vh,34px)", background:t.track, borderRadius:99, overflow:"hidden", position:"relative" }}>
        <div style={{ 
          width:`${w}%`, height:"100%", 
          background:`linear-gradient(90deg,${color},${color}bb)`, 
          borderRadius:99, 
          boxShadow:`0 0 12px ${color}40`,
          position:"relative"
        }}>
          <div style={{ position:"absolute", top:0, left:0, right:0, bottom:0, background:"linear-gradient(180deg,rgba(255,255,255,0.15) 0%,transparent 100%)", borderRadius:99 }} />
        </div>
      </div>
      <div style={{ width:"3vw", textAlign:"right", fontSize:"clamp(16px,2.2vh,28px)", fontWeight:900, color:t.text, fontVariantNumeric:"tabular-nums", flexShrink:0 }}>
        {val}
      </div>
      {pct !== undefined && (
        <div style={{ width:"3.2vw", textAlign:"right", fontSize:"clamp(10px,1.2vh,14px)", fontWeight:700, color, flexShrink:0, background:`${color}12`, padding:"0.2vh 0.3vw", borderRadius:8 }}>
          {pct}%
        </div>
      )}
    </div>
  );
}

function Panel({ children, title, icon: Icon, t, style }: { children:React.ReactNode; title?:string; icon?:any; t:T; style?:React.CSSProperties }) {
  return (
    <div style={{ 
      background:t.panel, border:`1px solid ${t.border}`, borderRadius:24, 
      padding:"2.2vh 1.8vw", display:"flex", flexDirection:"column", overflow:"hidden",
      boxShadow:`0 4px 20px rgba(0,0,0,0.04)`,
      ...style 
    }}>
      {title && (
        <div style={{ display:"flex", alignItems:"center", gap:"0.5vw", marginBottom:"1.4vh", flexShrink:0 }}>
          {Icon && (
            <div style={{ width:"2.6vh", height:"2.6vh", borderRadius:8, background:`${t.accent}15`, display:"flex", alignItems:"center", justifyContent:"center" }}>
              <Icon size={13} color={t.accent} />
            </div>
          )}
          <span style={{ fontSize:"clamp(10px,1.2vh,14px)", fontWeight:800, color:t.muted, textTransform:"uppercase", letterSpacing:"0.08em" }}>{title}</span>
        </div>
      )}
      {children}
    </div>
  );
}

function Donut({ data, size = 200, t }: { data:{ name:string; value:number; color:string }[]; size:number; t:T }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  if (!total) return null;
  const cx = size / 2, cy = size / 2, r = size * 0.38, inner = r * 0.62;
  let angle = -Math.PI / 2;
  const slices = data.map(d => {
    const sweep = (d.value / total) * 2 * Math.PI;
    const start = angle;
    angle += sweep;
    return { ...d, start, end: angle, sweep };
  });
  function arc(s: number, e: number, or: number, ir: number) {
    const x1 = cx + or * Math.cos(s), y1 = cy + or * Math.sin(s);
    const x2 = cx + or * Math.cos(e), y2 = cy + or * Math.sin(e);
    const x3 = cx + ir * Math.cos(e), y3 = cy + ir * Math.sin(e);
    const x4 = cx + ir * Math.cos(s), y4 = cy + ir * Math.sin(s);
    const lg = e - s > Math.PI ? 1 : 0;
    return `M${x1},${y1} A${or},${or},0,${lg},1,${x2},${y2} L${x3},${y3} A${ir},${ir},0,${lg},0,${x4},${y4} Z`;
  }
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} overflow="visible">
      <defs>
        {slices.map((s, i) => (
          <filter key={i} id={`donut-glow-${i}`}>
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        ))}
      </defs>
      {slices.filter(s => s.sweep > 0.04).map((s, i) => (
        <path key={i} d={arc(s.start, s.end, r, inner)} fill={s.color}
          filter={`url(#donut-glow-${i})`}
          style={{ opacity: 0.9 }} />
      ))}
      <circle cx={cx} cy={cy} r={inner - 4} fill={t.bg} opacity={0.5} />
      <text x={cx} y={cy - 6} textAnchor="middle" fill={t.text} fontSize={size * 0.13} fontWeight="900" fontFamily="Inter,system-ui">{total}</text>
      <text x={cx} y={cy + 16} textAnchor="middle" fill={t.muted} fontSize={size * 0.06} fontWeight="700" fontFamily="Inter,system-ui">VAGAS</text>
    </svg>
  );
}

function WaveBg({ t }: { t: T }) {
  return (
    <div style={{ position:"absolute", inset:0, overflow:"hidden", pointerEvents:"none", zIndex:0 }}>
      <svg viewBox="0 0 1440 900" preserveAspectRatio="none" style={{ position:"absolute", bottom:0, left:0, width:"100%", height:"30vh", opacity:0.03 }}>
        <path d="M0,600 C320,700 640,500 960,600 C1280,700 1440,550 1440,550 L1440,900 L0,900 Z" fill={t.accent} />
        <path d="M0,700 C320,750 640,650 960,750 C1280,800 1440,700 1440,700 L1440,900 L0,900 Z" fill={t.accent} opacity="0.5" />
      </svg>
      <div style={{ position:"absolute", top:"5vh", right:"5vw", width:"30vw", height:"30vw", borderRadius:"50%", background:`radial-gradient(circle, ${t.accent}06 0%, transparent 70%)` }} />
      <div style={{ position:"absolute", bottom:"10vh", left:"3vw", width:"20vw", height:"20vw", borderRadius:"50%", background:`radial-gradient(circle, ${t.accent}04 0%, transparent 70%)` }} />
    </div>
  );
}

function PulsingDot({ color }: { color: string }) {
  return (
    <span style={{ position:"relative", display:"inline-flex", width:8, height:8 }}>
      <span style={{ position:"absolute", inset:0, borderRadius:"50%", background:color, opacity:0.4, animation:"ping 1.5s cubic-bezier(0,0,0.2,1) infinite" }} />
      <span style={{ position:"relative", width:8, height:8, borderRadius:"50%", background:color }} />
    </span>
  );
}

export default function TvMode() {
  const [now, setNow]   = useState(new Date());
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const [fade, setFade] = useState<"in"|"out">("in");
  const [dark, setDark] = useState(() => localStorage.getItem("tv-dark") !== "false");
  const [tick, setTick] = useState(0);

  useEffect(() => { localStorage.setItem("tv-dark", String(dark)); }, [dark]);
  useEffect(() => { const i = setInterval(() => { setNow(new Date()); setTick(c => c+1); }, 1000); return () => clearInterval(i); }, []);

  useEffect(() => {
    if (paused) return;
    const i = setInterval(() => {
      setFade("out");
      setTimeout(() => { setPage(p => (p+1) % PAGES); setFade("in"); }, 500);
    }, PAGE_DUR);
    return () => clearInterval(i);
  }, [paused]);

  const go = (p: number) => { if (p === page) return; setFade("out"); setTimeout(() => { setPage(p); setFade("in"); }, 400); };
  const fn = useCallback(async (u: string) => { const r = await fetch(u,{credentials:"include"}); if(!r.ok) throw 0; return r.json(); }, []);
  const o  = { refetchInterval: REFRESH };

  const { data: met }    = useQuery<DashboardMetrics>({ queryKey:["/api/dashboard/metrics"], queryFn:()=>fn("/api/dashboard/metrics"), ...o });
  const { data: byStatus}= useQuery<JobsByStatusResponse>({ queryKey:["/api/dashboard/jobs-by-status"], queryFn:()=>fn("/api/dashboard/jobs-by-status"), ...o });
  const { data: byCo }   = useQuery<JobsByCompanyResponse>({ queryKey:["/api/dashboard/jobs-by-company"], queryFn:()=>fn("/api/dashboard/jobs-by-company"), ...o });
  const { data: slaD }   = useQuery<JobsSLAResponse>({ queryKey:["/api/dashboard/jobs-sla"], queryFn:()=>fn("/api/dashboard/jobs-sla"), ...o });
  const { data: prodD }  = useQuery<{productive:number;unproductive:number}>({ queryKey:["/api/dashboard/jobs-productivity"], queryFn:()=>fn("/api/dashboard/jobs-productivity"), ...o });
  const { data: recM }   = useQuery<{statuses:any[];recruiters:any[]}>({ queryKey:["/api/dashboard/recruiters-status-matrix"], queryFn:()=>fn("/api/dashboard/recruiters-status-matrix"), ...o });
  const { data: reason } = useQuery<any[]>({ queryKey:["/api/dashboard/jobs-by-opening-reason"], queryFn:()=>fn("/api/dashboard/jobs-by-opening-reason"), ...o });
  const { data: client } = useQuery<any[]>({ queryKey:["/api/dashboard/jobs-by-client"], queryFn:()=>fn("/api/dashboard/jobs-by-client"), ...o });
  const { data: creator }= useQuery<any[]>({ queryKey:["/api/dashboard/jobs-by-creator"], queryFn:()=>fn("/api/dashboard/jobs-by-creator"), ...o });
  const { data: stSum }  = useQuery<any[]>({ queryKey:["/api/dashboard/jobs-status-summary"], queryFn:()=>fn("/api/dashboard/jobs-status-summary"), ...o });

  const slaTotal = (slaD?.withinSLA||0) + (slaD?.outsideSLA||0);
  const slaPct   = slaTotal > 0 ? Math.round(((slaD?.withinSLA||0)/slaTotal)*100) : 0;
  const prodTotal= (prodD?.productive||0)+(prodD?.unproductive||0);
  const prodPct  = prodTotal > 0 ? Math.round(((prodD?.productive||0)/prodTotal)*100) : 0;

  const statuses  = (byStatus||[]).filter(s=>s.count>0).sort((a,b)=>b.count-a.count);
  const companies = (byCo||[]).filter(c=>c.count>0).sort((a,b)=>b.count-a.count).slice(0,8);
  const clients   = (client||[]).filter(c=>c.count>0).sort((a,b)=>b.count-a.count).slice(0,8);
  const creators  = (creator||[]).filter(c=>c.count>0).sort((a,b)=>b.count-a.count).slice(0,10);
  const reasons   = (reason||[]).filter(r=>r.count>0);
  const summary   = (stSum||[]).filter(s=>s.count>0).sort((a,b)=>b.count-a.count);
  const recs      = recM?.recruiters?.sort((a:any,b:any)=>b.total-a.total).slice(0,14)||[];
  const recSts    = recM?.statuses||[];
  const stTotal   = statuses.reduce((a,s)=>a+s.count,0);

  const t = dark ? DARK : LITE;

  const PAGE_NAMES = ["Visão Geral","Indicadores","Status & Distribuição","Performance","Recrutadores"];
  const PAGE_ICONS = [Activity, Target, PieChart, TrendingUp, Users];
  const elapsed = (tick * 1000) % PAGE_DUR;
  const progPct = paused ? 0 : Math.min((elapsed / PAGE_DUR) * 100, 100);

  return (
    <div style={{ position:"fixed", inset:0, overflow:"hidden", userSelect:"none", background:t.bg, fontFamily:"'Inter',system-ui,sans-serif", color:t.text }}>
      <style>{`
        @keyframes tvIn  { from{opacity:0;transform:translateY(20px) scale(0.98)} to{opacity:1;transform:none} }
        @keyframes tvOut { from{opacity:1;transform:none} to{opacity:0;transform:translateY(-10px) scale(0.99)} }
        @keyframes ping { 75%,100% { transform:scale(2); opacity:0 } }
        @keyframes shimmer { from{transform:translateX(-100%)} to{transform:translateX(100%)} }
        @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        .tv-in  { animation: tvIn .6s cubic-bezier(.16,1,.3,1) both }
        .tv-out { animation: tvOut .4s ease-in both }
      `}</style>

      <WaveBg t={t} />

      <header style={{ 
        display:"flex", alignItems:"center", justifyContent:"space-between", 
        height:"6vh", padding:"0 2.2vw", 
        borderBottom:`1px solid ${t.div}`, 
        flexShrink:0, position:"relative", zIndex:10,
        background: dark ? "rgba(5,13,26,0.8)" : "rgba(240,244,248,0.8)",
        backdropFilter:"blur(12px)"
      }}>
        <div style={{ display:"flex", alignItems:"center", gap:"1vw" }}>
          <img src="/logo-govagas.png" alt="GoVagas" style={{ height:"4vh", objectFit:"contain" }} />
          <span style={{ color:t.muted, fontSize:"clamp(10px,1.2vh,14px)", marginLeft:"0.3vw" }}>Gestão à Vista</span>
        </div>

        <div style={{ display:"flex", alignItems:"center", gap:"1vw" }}>
          <div style={{ display:"flex", alignItems:"center", gap:"0.3vw", background:t.track, borderRadius:16, padding:"0.4vh 0.6vw" }}>
            {Array.from({length:PAGES}).map((_,i)=>{
              const Icon = PAGE_ICONS[i];
              const active = i===page;
              return (
                <button key={i} onClick={()=>go(i)} style={{ 
                  display:"flex", alignItems:"center", gap:"0.3vw",
                  padding: active ? "0.4vh 0.8vw" : "0.4vh 0.5vw",
                  borderRadius:12, border:"none", cursor:"pointer",
                  background: active ? t.accent : "transparent",
                  color: active ? "#fff" : t.muted,
                  transition:"all .3s ease",
                  fontSize:"clamp(8px,0.9vh,11px)", fontWeight:700
                }}>
                  <Icon size={12} />
                  {active && <span>{PAGE_NAMES[i]}</span>}
                </button>
              );
            })}
          </div>

          <div style={{ width:"6vw", height:"4px", background:t.track, borderRadius:99, overflow:"hidden" }}>
            <div style={{ width:`${progPct}%`, height:"100%", background:`linear-gradient(90deg,${t.accent},#8b5cf6)`, borderRadius:99, transition:"width 1s linear", boxShadow:`0 0 8px ${t.accent}60` }} />
          </div>

          <div style={{ display:"flex", gap:"0.4vw" }}>
            <button onClick={()=>setPaused(p=>!p)} style={{ width:"3.6vh", height:"3.6vh", borderRadius:10, background:t.track, border:`1px solid ${t.border}`, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", transition:"all .2s" }}>
              {paused ? <Play size={14} color={t.accent}/> : <Pause size={14} color={t.sec}/>}
            </button>
            <button onClick={()=>setDark(d=>!d)} style={{ width:"3.6vh", height:"3.6vh", borderRadius:10, background:t.track, border:`1px solid ${t.border}`, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", transition:"all .2s" }}>
              {dark ? <Sun size={14} color="#f59e0b"/> : <Moon size={14} color="#6366f1"/>}
            </button>
          </div>

          <div style={{ display:"flex", alignItems:"center", gap:"0.5vw" }}>
            <PulsingDot color="#10b981" />
            <span style={{ fontWeight:800, fontSize:"clamp(14px,2.2vh,26px)", fontVariantNumeric:"tabular-nums", color:t.text, letterSpacing:"0.02em", fontFamily:"'Inter',monospace" }}>
              {format(now,"HH:mm:ss")}
            </span>
          </div>
        </div>
      </header>

      <div className={`tv-${fade}`} style={{ height:"calc(100vh - 6vh - 3vh)", padding:"1.2vh 2vw", overflow:"hidden", position:"relative", zIndex:1 }}>
        {page===0 && <P1 met={met} statuses={statuses} stTotal={stTotal} slaPct={slaPct} prodPct={prodPct} slaD={slaD} prodD={prodD} slaTotal={slaTotal} prodTotal={prodTotal} reasons={reasons} t={t} dark={dark} />}
        {page===1 && <P2Indicators slaPct={slaPct} prodPct={prodPct} slaD={slaD} prodD={prodD} slaTotal={slaTotal} prodTotal={prodTotal} met={met} reasons={reasons} t={t} />}
        {page===2 && <P3 statuses={statuses} stTotal={stTotal} companies={companies} clients={clients} t={t} dark={dark} />}
        {page===3 && <P4Perf creators={creators} summary={summary} t={t} />}
        {page===4 && <P5 recs={recs} recSts={recSts} t={t} />}
      </div>

      <footer style={{ 
        height:"3vh", display:"flex", alignItems:"center", justifyContent:"center", gap:"1.5vw", 
        borderTop:`1px solid ${t.div}`, position:"relative", zIndex:10,
        background: dark ? "rgba(5,13,26,0.6)" : "rgba(240,244,248,0.6)",
        backdropFilter:"blur(8px)"
      }}>
        <span style={{ color:t.muted, fontSize:"clamp(9px,1vh,12px)", fontWeight:600 }}>{format(now,"EEEE, dd 'de' MMMM 'de' yyyy",{locale:ptBR})}</span>
        <span style={{ color:t.div }}>·</span>
        <div style={{ display:"flex", alignItems:"center", gap:"0.3vw" }}>
          <PulsingDot color="#10b981" />
          <span style={{ color:"#10b981", fontSize:"clamp(9px,1vh,12px)", fontWeight:700 }}>Ao vivo</span>
        </div>
        <span style={{ color:t.div }}>·</span>
        <span style={{ color:t.muted, fontSize:"clamp(9px,1vh,12px)", fontWeight:500 }}>Atualização a cada 15s{paused?" · ⏸ PAUSADO":""}</span>
      </footer>
    </div>
  );
}

function P1({ met, statuses, stTotal, slaPct, prodPct, slaD, prodD, slaTotal, prodTotal, reasons, t, dark }: any) {
  const maxSt = statuses[0]?.count || 1;

  return (
    <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gridTemplateRows:"auto 1fr", gap:"1.2vh", height:"100%" }}>
      <MetricCard val={met?.totalJobs||0} label="Total de Vagas" color="#3b82f6" icon={Briefcase} gradient={GRAD[0]} t={t} />
      <MetricCard val={met?.activeJobs||0} label="Vagas Ativas" color="#10b981" icon={Zap} gradient={GRAD[3]} t={t} />
      <MetricCard val={met?.completedJobs||0} label="Concluídas" color="#22c55e" icon={CheckCircle2} t={t} />
      <MetricCard val={met?.cancelledJobs||0} label="Canceladas" color="#ef4444" icon={XCircle} t={t} />
      <MetricCard val={met?.totalCandidates||0} label="Candidatos" color="#8b5cf6" icon={Users} gradient={GRAD[1]} t={t} />

      <Panel title="Pipeline de Vagas" icon={BarChart3} t={t} style={{ gridColumn:"1 / 4" }}>
        <div style={{ flex:1, display:"flex", flexDirection:"column", justifyContent:"center", gap:"0.5vh" }}>
          {statuses.slice(0,9).map((s:any, i: number) => (
            <AnimBar key={s.status} label={s.status} val={s.count} max={maxSt}
              color={STC[s.status]||PAL[i%PAL.length]}
              pct={stTotal>0 ? Math.round((s.count/stTotal)*100) : 0} t={t} delay={i * 80} />
          ))}
        </div>
      </Panel>

      <Panel t={t} style={{ gridColumn:"4 / 6", display:"flex", flexDirection:"column", justifyContent:"space-between" }}>
        <div style={{ fontSize:"clamp(10px,1.2vh,14px)", fontWeight:800, color:t.muted, textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:"0.5vh", display:"flex", alignItems:"center", gap:"0.4vw" }}>
          <Target size={14} color={t.accent} /> Indicadores Chave
        </div>

        <div style={{ display:"flex", justifyContent:"space-around", alignItems:"center", flex:1 }}>
          <Ring pct={slaPct} color="sla" label="SLA" size={120} icon={Clock} />
          <div style={{ width:1, alignSelf:"stretch", margin:"1vh 0", background:`linear-gradient(180deg,transparent,${t.div},transparent)` }} />
          <Ring pct={prodPct} color="#3b82f6" label="Produtividade" size={120} icon={TrendingUp} />
        </div>

        {reasons.length > 0 && (
          <div style={{ marginTop:"0.8vh" }}>
            <div style={{ fontSize:"clamp(9px,1vh,12px)", color:t.muted, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:"0.6vh", textAlign:"center" }}>Motivo de Abertura</div>
            <div style={{ display:"flex", gap:"0.4vw", justifyContent:"center" }}>
              {reasons.slice(0,4).map((r:any) => (
                <div key={r.openingReason} style={{ flex:1, background: dark ? `${r.color||t.accent}10` : `${r.color||t.accent}08`, borderRadius:14, padding:"0.6vh 0.3vw", textAlign:"center", border:`1px solid ${r.color||t.accent}20` }}>
                  <div style={{ fontSize:"clamp(18px,2.8vh,36px)", fontWeight:900, color:r.color||t.accent, fontVariantNumeric:"tabular-nums" }}>{r.count}</div>
                  <div style={{ fontSize:"clamp(8px,0.85vh,10px)", color:t.sec, fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", padding:"0 4px" }}>{r.label||r.openingReason}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}

function P2Indicators({ slaPct, prodPct, slaD, prodD, slaTotal, prodTotal, met, reasons, t }: any) {
  const fillRate = met?.totalJobs > 0 ? Math.round(((met?.completedJobs||0) / met.totalJobs) * 100) : 0;
  const cancelRate = met?.totalJobs > 0 ? Math.round(((met?.cancelledJobs||0) / met.totalJobs) * 100) : 0;
  const activeRate = met?.totalJobs > 0 ? Math.round(((met?.activeJobs||0) / met.totalJobs) * 100) : 0;

  return (
    <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gridTemplateRows:"1fr 1fr", gap:"1.2vh", height:"100%" }}>

      <Panel title="SLA de Recrutamento" icon={Clock} t={t} style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"1.2vh" }}>
        <Ring pct={slaPct} color="sla" label="Dentro do Prazo" size={160} icon={Clock} />
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0.5vw", width:"100%" }}>
          <div style={{ background:"#10b98112", borderRadius:14, padding:"1vh 0.5vw", textAlign:"center", border:"1px solid #10b98120" }}>
            <div style={{ fontSize:"clamp(22px,3.2vh,42px)", fontWeight:900, color:"#10b981", fontVariantNumeric:"tabular-nums" }}>{slaD?.withinSLA||0}</div>
            <div style={{ fontSize:"clamp(8px,1vh,12px)", color:"#10b981", fontWeight:700 }}>Dentro</div>
          </div>
          <div style={{ background:"#ef444412", borderRadius:14, padding:"1vh 0.5vw", textAlign:"center", border:"1px solid #ef444420" }}>
            <div style={{ fontSize:"clamp(22px,3.2vh,42px)", fontWeight:900, color:"#ef4444", fontVariantNumeric:"tabular-nums" }}>{slaD?.outsideSLA||0}</div>
            <div style={{ fontSize:"clamp(8px,1vh,12px)", color:"#ef4444", fontWeight:700 }}>Fora</div>
          </div>
        </div>
      </Panel>

      <Panel title="Produtividade" icon={TrendingUp} t={t} style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"1.2vh" }}>
        <Ring pct={prodPct} color="#3b82f6" label="Vagas Produtivas" size={160} icon={Zap} />
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0.5vw", width:"100%" }}>
          <div style={{ background:"#3b82f612", borderRadius:14, padding:"1vh 0.5vw", textAlign:"center", border:"1px solid #3b82f620" }}>
            <div style={{ fontSize:"clamp(22px,3.2vh,42px)", fontWeight:900, color:"#3b82f6", fontVariantNumeric:"tabular-nums" }}>{prodD?.productive||0}</div>
            <div style={{ fontSize:"clamp(8px,1vh,12px)", color:"#3b82f6", fontWeight:700 }}>Produtivas</div>
          </div>
          <div style={{ background:"#f59e0b12", borderRadius:14, padding:"1vh 0.5vw", textAlign:"center", border:"1px solid #f59e0b20" }}>
            <div style={{ fontSize:"clamp(22px,3.2vh,42px)", fontWeight:900, color:"#f59e0b", fontVariantNumeric:"tabular-nums" }}>{prodD?.unproductive||0}</div>
            <div style={{ fontSize:"clamp(8px,1vh,12px)", color:"#f59e0b", fontWeight:700 }}>Improdutivas</div>
          </div>
        </div>
      </Panel>

      <Panel title="Preenchimento" icon={CheckCircle2} t={t} style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"1.2vh" }}>
        <Ring pct={fillRate} color="#22c55e" label="Taxa de Preenchimento" size={160} icon={CheckCircle2} />
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0.5vw", width:"100%" }}>
          <div style={{ background:"#22c55e12", borderRadius:14, padding:"1vh 0.5vw", textAlign:"center", border:"1px solid #22c55e20" }}>
            <div style={{ fontSize:"clamp(22px,3.2vh,42px)", fontWeight:900, color:"#22c55e", fontVariantNumeric:"tabular-nums" }}>{met?.completedJobs||0}</div>
            <div style={{ fontSize:"clamp(8px,1vh,12px)", color:"#22c55e", fontWeight:700 }}>Concluídas</div>
          </div>
          <div style={{ background:`${t.accent}12`, borderRadius:14, padding:"1vh 0.5vw", textAlign:"center", border:`1px solid ${t.accent}20` }}>
            <div style={{ fontSize:"clamp(22px,3.2vh,42px)", fontWeight:900, color:t.accent, fontVariantNumeric:"tabular-nums" }}>{met?.totalJobs||0}</div>
            <div style={{ fontSize:"clamp(8px,1vh,12px)", color:t.accent, fontWeight:700 }}>Total</div>
          </div>
        </div>
      </Panel>

      <Panel title="Cancelamento" icon={XCircle} t={t} style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"1.2vh" }}>
        <Ring pct={cancelRate} color="#ef4444" label="Taxa de Cancelamento" size={160} icon={XCircle} />
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0.5vw", width:"100%" }}>
          <div style={{ background:"#ef444412", borderRadius:14, padding:"1vh 0.5vw", textAlign:"center", border:"1px solid #ef444420" }}>
            <div style={{ fontSize:"clamp(22px,3.2vh,42px)", fontWeight:900, color:"#ef4444", fontVariantNumeric:"tabular-nums" }}>{met?.cancelledJobs||0}</div>
            <div style={{ fontSize:"clamp(8px,1vh,12px)", color:"#ef4444", fontWeight:700 }}>Canceladas</div>
          </div>
          <div style={{ background:"#10b98112", borderRadius:14, padding:"1vh 0.5vw", textAlign:"center", border:"1px solid #10b98120" }}>
            <div style={{ fontSize:"clamp(22px,3.2vh,42px)", fontWeight:900, color:"#10b981", fontVariantNumeric:"tabular-nums" }}>{(met?.totalJobs||0) - (met?.cancelledJobs||0)}</div>
            <div style={{ fontSize:"clamp(8px,1vh,12px)", color:"#10b981", fontWeight:700 }}>Mantidas</div>
          </div>
        </div>
      </Panel>

      <Panel title="Vagas Ativas" icon={Zap} t={t} style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"1.2vh" }}>
        <Ring pct={activeRate} color="#8b5cf6" label="Taxa de Atividade" size={160} icon={Activity} />
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0.5vw", width:"100%" }}>
          <div style={{ background:"#8b5cf612", borderRadius:14, padding:"1vh 0.5vw", textAlign:"center", border:"1px solid #8b5cf620" }}>
            <div style={{ fontSize:"clamp(22px,3.2vh,42px)", fontWeight:900, color:"#8b5cf6", fontVariantNumeric:"tabular-nums" }}>{met?.activeJobs||0}</div>
            <div style={{ fontSize:"clamp(8px,1vh,12px)", color:"#8b5cf6", fontWeight:700 }}>Ativas</div>
          </div>
          <div style={{ background:`${t.muted}12`, borderRadius:14, padding:"1vh 0.5vw", textAlign:"center", border:`1px solid ${t.muted}20` }}>
            <div style={{ fontSize:"clamp(22px,3.2vh,42px)", fontWeight:900, color:t.sec, fontVariantNumeric:"tabular-nums" }}>{(met?.totalJobs||0) - (met?.activeJobs||0)}</div>
            <div style={{ fontSize:"clamp(8px,1vh,12px)", color:t.sec, fontWeight:700 }}>Inativas</div>
          </div>
        </div>
      </Panel>

      <Panel title="Motivo de Abertura" icon={BarChart3} t={t} style={{ gridColumn:"2 / 5" }}>
        <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", gap:"2.5vw" }}>
          {(!reasons || reasons.length === 0) && (
            <span style={{ color:t.muted, fontSize:"clamp(12px,1.4vh,16px)", fontWeight:600 }}>Sem dados de motivo de abertura</span>
          )}
          {(reasons||[]).slice(0,4).map((r:any, i:number) => {
            const total = (reasons||[]).reduce((a:number, x:any) => a + (x.count||0), 0);
            const pct = total > 0 ? Math.round(((r.count||0) / total) * 100) : 0;
            return (
              <div key={r.openingReason} style={{ textAlign:"center", flex:1 }}>
                <div style={{ 
                  width:"clamp(70px,10vh,120px)", height:"clamp(70px,10vh,120px)", 
                  borderRadius:"50%", margin:"0 auto 1vh",
                  background:`conic-gradient(${r.color||PAL[i]} ${pct * 3.6}deg, ${t.track} 0deg)`,
                  display:"flex", alignItems:"center", justifyContent:"center",
                  boxShadow:`0 4px 20px ${r.color||PAL[i]}30`
                }}>
                  <div style={{ width:"70%", height:"70%", borderRadius:"50%", background:t.bg, display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column" }}>
                    <span style={{ fontSize:"clamp(20px,3vh,40px)", fontWeight:900, color:r.color||PAL[i] }}>{r.count}</span>
                  </div>
                </div>
                <div style={{ fontSize:"clamp(9px,1.2vh,14px)", color:t.sec, fontWeight:700, marginBottom:"0.3vh" }}>{r.label||r.openingReason}</div>
                <div style={{ fontSize:"clamp(12px,1.6vh,20px)", color:r.color||PAL[i], fontWeight:900 }}>{pct}%</div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

function P3({ statuses, stTotal, companies, clients, t, dark }: any) {
  const maxSt  = statuses[0]?.count || 1;
  const maxCo  = companies[0]?.count || 1;
  const maxCl  = clients[0]?.count  || 1;
  const donut  = statuses.slice(0,8).map((s:any)=>({ name:s.status, value:s.count, color:STC[s.status]||"#6b7280" }));

  return (
    <div style={{ display:"grid", gridTemplateColumns:"1.4fr 1fr", gap:"1.2vh", height:"100%" }}>
      <Panel title={`Distribuição por Status — ${stTotal} vagas`} icon={PieChart} t={t}>
        <div style={{ flex:1, display:"flex", flexDirection:"column", justifyContent:"center", gap:"0.4vh" }}>
          {statuses.slice(0,10).map((s:any, i: number) => {
            const pct = stTotal>0 ? Math.round((s.count/stTotal)*100) : 0;
            const color = STC[s.status]||PAL[i%PAL.length];
            return (
              <div key={s.status} style={{ display:"flex", alignItems:"center", gap:"0.7vw" }}>
                <div style={{ width:14, height:14, borderRadius:6, background:color, flexShrink:0, boxShadow:`0 2px 8px ${color}40` }} />
                <div style={{ width:"30%", fontSize:"clamp(11px,1.35vh,16px)", color:t.sec, fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{s.status}</div>
                <div style={{ flex:1, height:"clamp(20px,2.6vh,32px)", background:t.track, borderRadius:99, overflow:"hidden" }}>
                  <div style={{ width:`${(s.count/maxSt)*100}%`, height:"100%", background:`linear-gradient(90deg,${color},${color}aa)`, borderRadius:99, boxShadow:`0 0 10px ${color}50`, transition:"width 1.4s ease", position:"relative" }}>
                    <div style={{ position:"absolute", inset:0, background:"linear-gradient(180deg,rgba(255,255,255,0.15),transparent)", borderRadius:99 }} />
                  </div>
                </div>
                <div style={{ width:"3.5vw", textAlign:"right", fontSize:"clamp(18px,2.4vh,30px)", fontWeight:900, color:t.text, fontVariantNumeric:"tabular-nums", flexShrink:0 }}>{s.count}</div>
                <div style={{ width:"3vw", textAlign:"right", fontSize:"clamp(11px,1.2vh,14px)", fontWeight:700, color, flexShrink:0, background:`${color}12`, padding:"0.2vh 0.3vw", borderRadius:8 }}>{pct}%</div>
              </div>
            );
          })}
        </div>
      </Panel>

      <div style={{ display:"grid", gridTemplateRows:"auto 1fr 1fr", gap:"1vh" }}>
        <Panel t={t} style={{ display:"flex", flexDirection:"row", alignItems:"center", gap:"1.2vw", padding:"1.2vh 1.2vw" }}>
          <Donut data={donut} size={140} t={t} />
          <div style={{ flex:1, display:"flex", flexDirection:"column", gap:"0.5vh" }}>
            {donut.slice(0,6).map((d:any) => (
              <div key={d.name} style={{ display:"flex", alignItems:"center", gap:"0.4vw" }}>
                <div style={{ width:12, height:12, borderRadius:4, background:d.color, flexShrink:0, boxShadow:`0 2px 6px ${d.color}40` }} />
                <span style={{ flex:1, fontSize:"clamp(9px,1.1vh,13px)", color:t.sec, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{d.name}</span>
                <span style={{ fontSize:"clamp(13px,1.7vh,20px)", fontWeight:800, color:t.text, fontVariantNumeric:"tabular-nums" }}>{d.value}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Top Empresas" icon={Briefcase} t={t} style={{ padding:"1.2vh 1.2vw" }}>
          <div style={{ flex:1, display:"flex", flexDirection:"column", justifyContent:"center", gap:"0.35vh" }}>
            {companies.slice(0,4).map((c:any,i:number) => (
              <AnimBar key={c.company||i} label={c.company||"N/A"} val={c.count} max={maxCo} color={PAL[i%PAL.length]} rank={i} t={t} delay={i*60} />
            ))}
          </div>
        </Panel>

        <Panel title="Top Clientes" icon={Users} t={t} style={{ padding:"1.2vh 1.2vw" }}>
          <div style={{ flex:1, display:"flex", flexDirection:"column", justifyContent:"center", gap:"0.35vh" }}>
            {clients.slice(0,4).map((c:any,i:number) => (
              <AnimBar key={c.clientName||i} label={c.clientName||"N/A"} val={c.count} max={maxCl} color={PAL[(i+4)%PAL.length]} rank={i} t={t} delay={i*60} />
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function P4Perf({ creators, summary, t }: any) {
  const maxCr  = creators[0]?.count  || 1;
  const maxAvg = summary.reduce((a:number,s:any)=>Math.max(a,Math.round(s.avgDays||0)),1);

  return (
    <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gridTemplateRows:"1fr 1fr", gap:"1.4vh", height:"100%" }}>
      <Panel title="Ranking — Criadores de Vagas" icon={Award} t={t} style={{ gridRow:"1 / 3" }}>
        <div style={{ flex:1, display:"flex", flexDirection:"column", justifyContent:"center", gap:"0.5vh" }}>
          {creators.slice(0,12).map((c:any,i:number) => {
            const medal = i===0?"#f59e0b":i===1?"#94a3b8":i===2?"#cd7c2f":t.muted;
            const pct = (c.count/maxCr)*100;
            return (
              <div key={c.creatorName||i} style={{ display:"flex", alignItems:"center", gap:"0.5vw", padding:"0.5vh 0.5vw", borderRadius:14, background: i<3 ? `${medal}12` : "transparent", border: i<3 ? `1px solid ${medal}20` : "none" }}>
                <div style={{ width:"2.2vw", textAlign:"center", fontWeight:900, fontSize:"clamp(10px,1.2vh,14px)", color:medal, flexShrink:0 }}>
                  {i<3 ? ["🥇","🥈","🥉"][i] : `#${i+1}`}
                </div>
                <div style={{ flex:1, fontSize:"clamp(10px,1.3vh,15px)", color:t.text, fontWeight: i<3?800:500, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                  {c.creatorName?.split(" ").slice(0,2).join(" ")||"N/A"}
                </div>
                <div style={{ width:"30%", height:"clamp(14px,1.8vh,22px)", background:t.track, borderRadius:99, overflow:"hidden" }}>
                  <div style={{ width:`${pct}%`, height:"100%", background:PAL[i%PAL.length], borderRadius:99, transition:"width 1.4s ease" }} />
                </div>
                <div style={{ width:"2.4vw", textAlign:"right", fontSize:"clamp(16px,2vh,24px)", fontWeight:900, color:i<3?medal:t.text, fontVariantNumeric:"tabular-nums", flexShrink:0 }}>
                  {c.count}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title="Tempo Médio por Status" icon={Clock} t={t} style={{ gridColumn:"2 / 4", gridRow:"1 / 3" }}>
        <div style={{ flex:1, display:"flex", flexDirection:"column", justifyContent:"center", gap:"0.6vh" }}>
          {summary.slice(0,10).map((s:any,i:number) => {
            const avg = Math.round(s.avgDays||0);
            const color = STC[s.status]||PAL[i%PAL.length];
            const w = maxAvg > 0 ? (avg/maxAvg)*100 : 0;
            return (
              <div key={s.status} style={{ display:"flex", alignItems:"center", gap:"0.8vw" }}>
                <div style={{ width:"26%", textAlign:"right", fontSize:"clamp(10px,1.3vh,15px)", color:t.sec, fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{s.status}</div>
                <div style={{ 
                  width:"3vw", textAlign:"center", fontSize:"clamp(12px,1.5vh,18px)", fontWeight:800, color, flexShrink:0,
                  background:`${color}12`, borderRadius:10, padding:"0.3vh 0.2vw", border:`1px solid ${color}20`
                }}>{s.count}</div>
                <div style={{ flex:1, height:"clamp(18px,2.4vh,30px)", background:t.track, borderRadius:99, overflow:"hidden" }}>
                  <div style={{ width:`${w}%`, height:"100%", background:`linear-gradient(90deg,${color},${color}bb)`, borderRadius:99, transition:"width 1.4s ease", position:"relative" }}>
                    <div style={{ position:"absolute", inset:0, background:"linear-gradient(180deg,rgba(255,255,255,0.12),transparent)", borderRadius:99 }} />
                  </div>
                </div>
                <div style={{ 
                  width:"4vw", textAlign:"right", fontSize:"clamp(16px,2.2vh,28px)", fontWeight:900, color, fontVariantNumeric:"tabular-nums", flexShrink:0,
                  display:"flex", alignItems:"baseline", justifyContent:"flex-end", gap:"2px"
                }}>
                  {avg}<span style={{ fontSize:"clamp(10px,1.1vh,13px)", fontWeight:700, opacity:0.7 }}>d</span>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

function P5({ recs, recSts, t }: { recs:any[]; recSts:any[]; t:T }) {
  if (!recs.length) return (
    <div style={{ height:"100%", display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ textAlign:"center" }}>
        <Users size={48} color={t.muted} style={{ marginBottom:"2vh" }} />
        <span style={{ color:t.muted, fontSize:"clamp(16px,2.4vh,30px)", fontWeight:700, display:"block" }}>Sem dados de recrutadores</span>
      </div>
    </div>
  );

  const maxTotal = recs[0]?.total || 1;

  return (
    <div style={{ display:"grid", gridTemplateColumns:"1.7fr 1fr", gap:"1.4vh", height:"100%" }}>
      <Panel title={`Matriz por Recrutador — ${recs.length} recrutadores`} icon={Users} t={t} style={{ overflow:"hidden" }}>
        <div style={{ flex:1, overflow:"hidden" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", tableLayout:"fixed" }}>
            <thead>
              <tr>
                <th style={{ textAlign:"left", padding:"0.8vh 0.5vw", fontSize:"clamp(9px,1.05vh,12px)", color:t.muted, fontWeight:800, borderBottom:`2px solid ${t.div}`, textTransform:"uppercase", width:"24%" }}>Recrutador</th>
                {recSts.slice(0,7).map((st:any) => (
                  <th key={st.key} style={{ textAlign:"center", padding:"0.8vh 0.2vw", fontSize:"clamp(8px,0.95vh,11px)", color:st.color||t.muted, fontWeight:800, borderBottom:`2px solid ${t.div}`, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                    {st.label?.length>10 ? st.label.slice(0,10)+"…" : st.label}
                  </th>
                ))}
                <th style={{ textAlign:"center", padding:"0.8vh 0.4vw", fontSize:"clamp(9px,1.05vh,13px)", color:t.accent, fontWeight:900, borderBottom:`2px solid ${t.div}`, textTransform:"uppercase", width:"8%" }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {recs.map((rec:any,idx:number) => (
                <tr key={rec.recruiterId} style={{ background: idx%2===1 ? `${t.track}` : "transparent", transition:"background .2s" }}>
                  <td style={{ padding:"0.7vh 0.5vw", fontSize:"clamp(10px,1.2vh,14px)", color:t.text, fontWeight:600, borderBottom:`1px solid ${t.div}`, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                    <span style={{ 
                      color: idx<3 ? PAL[idx] : t.muted, marginRight:"0.3vw", fontWeight:900, fontSize:"clamp(9px,1.05vh,12px)",
                      display:"inline-flex", alignItems:"center", justifyContent:"center",
                      width:"1.8vw", height:"1.8vw", borderRadius:6,
                      background: idx<3 ? `${PAL[idx]}15` : "transparent"
                    }}>
                      {idx<3 ? ["🥇","🥈","🥉"][idx] : `${idx+1}`}
                    </span>
                    {rec.recruiterName?.split(" ").slice(0,2).join(" ")}
                  </td>
                  {recSts.slice(0,7).map((st:any) => {
                    const v = rec.statusCounts?.[st.key]||0;
                    return (
                      <td key={st.key} style={{ textAlign:"center", padding:"0.7vh 0.2vw", fontSize:"clamp(13px,1.7vh,20px)", fontWeight: v>0?800:400, color: v>0 ? st.color : `${t.muted}60`, borderBottom:`1px solid ${t.div}`, fontVariantNumeric:"tabular-nums" }}>
                        {v>0 ? v : "·"}
                      </td>
                    );
                  })}
                  <td style={{ 
                    textAlign:"center", padding:"0.7vh 0.4vw", fontSize:"clamp(16px,2.1vh,26px)", fontWeight:900, 
                    color:t.accent, borderBottom:`1px solid ${t.div}`, fontVariantNumeric:"tabular-nums",
                    background:`${t.accent}08`
                  }}>
                    {rec.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Ranking de Produtividade" icon={Award} t={t}>
        <div style={{ flex:1, display:"flex", flexDirection:"column", justifyContent:"center", gap:"0.55vh" }}>
          {recs.slice(0,12).map((rec:any,i:number) => {
            const pct  = (rec.total/maxTotal)*100;
            const medal= i===0?"#f59e0b":i===1?"#94a3b8":i===2?"#cd7c2f":t.muted;
            const color= PAL[i%PAL.length];
            return (
              <div key={rec.recruiterId} style={{ display:"flex", alignItems:"center", gap:"0.5vw", padding:"0.5vh 0.5vw", borderRadius:14, background: i<3 ? `${medal}10` : "transparent", border: i<3 ? `1px solid ${medal}18` : "none" }}>
                <div style={{ 
                  width:"2.2vw", height:"2.2vw", borderRadius:8, 
                  display:"flex", alignItems:"center", justifyContent:"center",
                  fontSize:"clamp(9px,1.1vh,13px)", color:medal, fontWeight:900, flexShrink:0,
                  background: i<3 ? `${medal}15` : "transparent"
                }}>
                  {i<3 ? ["🥇","🥈","🥉"][i] : `${i+1}`}
                </div>
                <div style={{ flex:1, fontSize:"clamp(10px,1.2vh,14px)", color:t.text, fontWeight:i<3?800:500, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                  {rec.recruiterName?.split(" ").slice(0,2).join(" ")||"N/A"}
                </div>
                <div style={{ width:"35%", height:"clamp(14px,1.6vh,20px)", background:t.track, borderRadius:99, overflow:"hidden", flexShrink:0 }}>
                  <div style={{ width:`${pct}%`, height:"100%", background:`linear-gradient(90deg,${color},${color}bb)`, borderRadius:99, transition:"width 1.4s ease", boxShadow: i<3 ? `0 0 8px ${color}60` : "none" }} />
                </div>
                <div style={{ width:"2.5vw", textAlign:"right", fontSize:"clamp(16px,2.1vh,26px)", fontWeight:900, color:i<3?medal:t.text, fontVariantNumeric:"tabular-nums", flexShrink:0 }}>
                  {rec.total}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

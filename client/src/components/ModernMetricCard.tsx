import { cn } from "@/lib/utils";
import { LucideIcon, TrendingUp, TrendingDown, Minus } from "lucide-react";

interface ModernMetricCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  trend?: {
    value: string;
    direction: "up" | "down" | "neutral";
  };
  icon: LucideIcon;
  color: "blue" | "violet" | "emerald" | "rose" | "amber" | "cyan" | "indigo";
  onClick?: () => void;
  className?: string;
  animationDelay?: number;
}

const colorVariants = {
  blue: {
    gradient: "from-blue-500 to-blue-600",
    glow: "shadow-blue-500/20",
    iconBg: "bg-gradient-to-br from-blue-500 to-blue-600",
    accent: "border-l-blue-500",
    light: "bg-blue-50 dark:bg-blue-950/40",
    text: "text-blue-600 dark:text-blue-400",
  },
  violet: {
    gradient: "from-violet-500 to-violet-600",
    glow: "shadow-violet-500/20",
    iconBg: "bg-gradient-to-br from-violet-500 to-violet-600",
    accent: "border-l-violet-500",
    light: "bg-violet-50 dark:bg-violet-950/40",
    text: "text-violet-600 dark:text-violet-400",
  },
  emerald: {
    gradient: "from-emerald-500 to-emerald-600",
    glow: "shadow-emerald-500/20",
    iconBg: "bg-gradient-to-br from-emerald-500 to-emerald-600",
    accent: "border-l-emerald-500",
    light: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-600 dark:text-emerald-400",
  },
  rose: {
    gradient: "from-rose-500 to-rose-600",
    glow: "shadow-rose-500/20",
    iconBg: "bg-gradient-to-br from-rose-500 to-rose-600",
    accent: "border-l-rose-500",
    light: "bg-rose-50 dark:bg-rose-950/40",
    text: "text-rose-600 dark:text-rose-400",
  },
  amber: {
    gradient: "from-amber-500 to-amber-600",
    glow: "shadow-amber-500/20",
    iconBg: "bg-gradient-to-br from-amber-500 to-amber-600",
    accent: "border-l-amber-500",
    light: "bg-amber-50 dark:bg-amber-950/40",
    text: "text-amber-600 dark:text-amber-400",
  },
  cyan: {
    gradient: "from-cyan-500 to-cyan-600",
    glow: "shadow-cyan-500/20",
    iconBg: "bg-gradient-to-br from-cyan-500 to-cyan-600",
    accent: "border-l-cyan-500",
    light: "bg-cyan-50 dark:bg-cyan-950/40",
    text: "text-cyan-600 dark:text-cyan-400",
  },
  indigo: {
    gradient: "from-indigo-500 to-indigo-600",
    glow: "shadow-indigo-500/20",
    iconBg: "bg-gradient-to-br from-indigo-500 to-indigo-600",
    accent: "border-l-indigo-500",
    light: "bg-indigo-50 dark:bg-indigo-950/40",
    text: "text-indigo-600 dark:text-indigo-400",
  },
};

export default function ModernMetricCard({
  title,
  value,
  subtitle,
  trend,
  icon: Icon,
  color,
  onClick,
  className,
}: ModernMetricCardProps) {
  const colors = colorVariants[color];

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl border-l-4 bg-card",
        "shadow-sm hover:shadow-lg transition-all duration-300",
        "hover:-translate-y-1 cursor-pointer",
        colors.accent,
        className
      )}
      onClick={onClick}
    >
      <div className={cn(
        "absolute top-0 right-0 w-32 h-32 -mr-8 -mt-8 rounded-full opacity-10",
        "bg-gradient-to-br",
        colors.gradient
      )} />
      
      <div className="relative p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {title}
            </p>
            <div className="flex items-baseline gap-3">
              <span className={cn("text-4xl font-bold tracking-tight", colors.text)}>
                {value}
              </span>
              {trend && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full",
                    trend.direction === "up" && "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300",
                    trend.direction === "down" && "bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300",
                    trend.direction === "neutral" && "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                  )}
                >
                  {trend.direction === "up" && <TrendingUp className="w-3 h-3" />}
                  {trend.direction === "down" && <TrendingDown className="w-3 h-3" />}
                  {trend.direction === "neutral" && <Minus className="w-3 h-3" />}
                  {trend.value}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
          
          <div className={cn(
            "w-12 h-12 rounded-xl flex items-center justify-center shadow-lg",
            "group-hover:scale-110 transition-transform duration-300",
            colors.iconBg,
            `shadow-lg ${colors.glow}`
          )}>
            <Icon className="h-6 w-6 text-white" />
          </div>
        </div>
      </div>
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: number | string;
  total?: number;
  color?: string;
  showProgress?: boolean;
  onClick?: () => void;
}

export function StatCard({ label, value, total, color = "#6b7280", showProgress = true, onClick }: StatCardProps) {
  const percentage = total && total > 0 ? (Number(value) / total) * 100 : 0;
  
  return (
    <div 
      className="flex items-center justify-between py-3 px-4 rounded-xl bg-muted/30 hover:bg-muted/60 transition-all duration-200 cursor-pointer border border-transparent hover:border-border/50 hover:shadow-sm"
      onClick={onClick}
    >
      <div className="flex items-center gap-3">
        <div 
          className="w-3 h-3 rounded-full shadow-sm"
          style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}40` }}
        />
        <span className="text-sm font-medium text-foreground">{label}</span>
      </div>
      <div className="flex items-center gap-3">
        {showProgress && total && total > 0 && (
          <div className="w-24 h-2.5 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full rounded-full transition-all duration-700 ease-out"
              style={{ 
                width: `${Math.min(percentage, 100)}%`, 
                backgroundColor: color,
                boxShadow: `0 0 6px ${color}60`
              }}
            />
          </div>
        )}
        <span className="text-base font-bold text-foreground min-w-[40px] text-right">{value}</span>
        {total && total > 0 && (
          <span className="text-xs text-muted-foreground min-w-[40px]">
            {percentage.toFixed(0)}%
          </span>
        )}
      </div>
    </div>
  );
}

interface ProductivityCardProps {
  title: string;
  subtitle?: string;
  mainValue: string | number;
  mainLabel?: string;
  trend?: { value: string; isPositive: boolean };
  items?: { label: string; value: string | number; color?: string }[];
}

export function ProductivityCard({ title, subtitle, mainValue, mainLabel, trend, items }: ProductivityCardProps) {
  return (
    <div className="relative overflow-hidden bg-card rounded-xl border shadow-sm">
      <div className="absolute top-0 right-0 w-40 h-40 -mr-16 -mt-16 rounded-full bg-gradient-to-br from-violet-500/10 to-purple-500/10" />
      
      <div className="relative p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          {trend && (
            <span className={cn(
              "inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full",
              trend.isPositive 
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300" 
                : "bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300"
            )}>
              {trend.isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {trend.value}
            </span>
          )}
        </div>
        
        <div className="text-center py-4">
          <div className="text-5xl font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">
            {mainValue}
          </div>
          {mainLabel && <p className="text-sm text-muted-foreground mt-2">{mainLabel}</p>}
        </div>
        
        {items && items.length > 0 && (
          <div className="space-y-2 mt-4 pt-4 border-t">
            {items.map((item, index) => (
              <div key={index} className="flex items-center justify-between text-sm py-1">
                <div className="flex items-center gap-2">
                  <div 
                    className="w-2.5 h-2.5 rounded-full" 
                    style={{ backgroundColor: item.color || "#6b7280", boxShadow: `0 0 6px ${item.color || "#6b7280"}40` }} 
                  />
                  <span className="text-muted-foreground">{item.label}</span>
                </div>
                <span className="font-semibold">{item.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface DonutChartProps {
  data: { label: string; value: number; color: string }[];
  centerLabel?: string;
  centerValue?: string | number;
  size?: number;
}

export function DonutChart({ data, centerLabel, centerValue, size = 180 }: DonutChartProps) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  
  let cumulativeAngle = 0;
  
  return (
    <div className="relative flex items-center justify-center">
      <svg width={size} height={size} className="drop-shadow-lg">
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-muted/20"
        />
        
        {data.map((segment, index) => {
          const percentage = total > 0 ? (segment.value / total) * 100 : 0;
          const segmentLength = (percentage / 100) * circumference;
          const startAngle = cumulativeAngle;
          cumulativeAngle += (percentage / 100) * 360;
          
          return (
            <circle
              key={index}
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${segmentLength} ${circumference}`}
              strokeDashoffset={0}
              strokeLinecap="round"
              className="transition-all duration-1000 ease-out"
              style={{
                transformOrigin: `${center}px ${center}px`,
                transform: `rotate(${startAngle - 90}deg)`
              }}
            />
          );
        })}
      </svg>
      
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold text-foreground">{centerValue}</span>
        {centerLabel && (
          <span className="text-sm text-muted-foreground font-medium">{centerLabel}</span>
        )}
      </div>
    </div>
  );
}

interface FunnelChartProps {
  data: { label: string; value: number; color: string }[];
}

export function FunnelChart({ data }: FunnelChartProps) {
  const maxValue = Math.max(...data.map(d => d.value));
  
  return (
    <div className="space-y-4">
      {data.map((item, index) => {
        const percentage = (item.value / maxValue) * 100;
        return (
          <div key={index} className="group">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full shadow-sm" 
                  style={{ backgroundColor: item.color, boxShadow: `0 0 8px ${item.color}50` }} 
                />
                <span className="text-sm font-medium text-foreground">{item.label}</span>
              </div>
              <span className="text-lg font-bold" style={{ color: item.color }}>{item.value}</span>
            </div>
            <div className="h-3 bg-muted/50 rounded-full overflow-hidden">
              <div 
                className="h-full rounded-full transition-all duration-700 ease-out group-hover:brightness-110"
                style={{ 
                  width: `${percentage}%`, 
                  backgroundColor: item.color,
                  boxShadow: `0 0 12px ${item.color}40`
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

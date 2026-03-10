import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getJobDisplayId(job: { jobCode?: string | null; purchaseOrder?: string | null; id?: string }): string {
  if (job.purchaseOrder) return job.purchaseOrder;
  return job.jobCode || job.id?.slice(0, 6) || "N/A";
}

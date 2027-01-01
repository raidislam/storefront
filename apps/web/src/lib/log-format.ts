import type { SupportLogStatus } from "contracts";
import { format } from "date-fns";

export const statusLabels: Record<SupportLogStatus, string> = {
  RESOLVED: "Resolved",
  ESCALATED: "Escalated",
  SKIPPED: "Skipped",
  FAILED: "Failed",
};

export const formatLogTime = (iso: string) => format(new Date(iso), "d MMM yyyy, h:mm a");

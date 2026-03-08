import { format, formatDistanceToNowStrict } from "date-fns";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatCurrency(value: number | string) {
  return currencyFormatter.format(Number(value));
}

export function formatDateTime(value: Date | string | null | undefined) {
  if (!value) {
    return "Not scheduled";
  }

  return format(new Date(value), "MMM d, yyyy h:mm a");
}

export function formatRelativeTime(value: Date | string | null | undefined) {
  if (!value) {
    return "Never";
  }

  return formatDistanceToNowStrict(new Date(value), { addSuffix: true });
}

export function truncateMiddle(value: string, visible = 6) {
  if (value.length <= visible * 2) {
    return value;
  }

  return `${value.slice(0, visible)}...${value.slice(-visible)}`;
}

export function createClockFormatters(timeZone: string) {
  const menu = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const big = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" });
  return {
    /** e.g. "Mon 3:45 PM" */
    menu: (d: Date) => menu.format(d),
    /** e.g. "15:45" */
    big: (d: Date) => big.format(d),
  };
}

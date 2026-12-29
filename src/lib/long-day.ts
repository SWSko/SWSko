/** „štvrtok 17. decembra 2026“ */
export const longDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("sk-SK", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

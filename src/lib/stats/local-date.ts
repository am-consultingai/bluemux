/** YYYY-MM-DD in the server's time zone. Plain Date maths, because it runs once per history line. */
export const toLocalDate = (timestamp: string | number): string | null => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

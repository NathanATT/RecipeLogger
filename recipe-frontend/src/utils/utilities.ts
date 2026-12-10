
export const formatNumberWithCommas = (num: string): string => {
  return num.replace(/\B(?<!\.\d*)(?=(\d{3})+(?!\d))/g, ",");
}


/**
 * The most useful message from a failed API call: the server's detailed
 * `error`, then its `message`, then the fallback.
 */
export const apiErrorMessage = (err: unknown, fallback: string): string => {
  const data = (err as { response?: { data?: { message?: unknown; error?: unknown } } })?.response?.data;
  if (data && typeof data.error === 'string' && data.error) return data.error;
  if (data && typeof data.message === 'string' && data.message) return data.message;
  return fallback;
};

/** A YYYY-MM-DD date input as the start or end of that day in the user's time zone. */
export const localDayBoundary = (day: string, edge: 'start' | 'end'): string => {
  const [y, m, d] = day.split('-').map(Number);
  const date = edge === 'start'
    ? new Date(y, m - 1, d, 0, 0, 0, 0)
    : new Date(y, m - 1, d, 23, 59, 59, 999);
  return isNaN(date.getTime()) ? day : date.toISOString();
};

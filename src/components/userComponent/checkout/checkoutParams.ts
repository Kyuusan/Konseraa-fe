type SearchParams = Record<string, string | string[] | undefined>;

/** One string query parameter, or undefined when missing or repeated. */
export const param = (params: SearchParams, key: string) => {
  const value = params[key];
  return typeof value === "string" ? value : undefined;
};

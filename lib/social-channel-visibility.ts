const hiddenChannelTokens = new Set(["twitter", "x", "youtube", "newsletter"]);

export function isSocialChannelVisible(platform: string, title: string): boolean {
  const tokens = `${platform} ${title}`.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return !tokens.some((token) => hiddenChannelTokens.has(token));
}

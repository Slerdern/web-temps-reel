const LOCAL_WEB_ORIGINS = [
  /^http:\/\/localhost(?::\d+)?$/,
  /^http:\/\/127\.0\.0\.1(?::\d+)?$/
];

export function getAllowedOrigins(): (string | RegExp)[] {
  const configuredOrigin = process.env.WEB_ORIGIN;
  return configuredOrigin
    ? [configuredOrigin, ...LOCAL_WEB_ORIGINS]
    : LOCAL_WEB_ORIGINS;
}

/**
 * Parses raw User-Agent headers and network sockets into structured device metadata.
 * Zero-dependency, lightweight, and resilient for session fingerprinting.
 */
export const parseUserAgent = (userAgentString = "") => {
  const ua = userAgentString.toLowerCase();

  // 1. Detect Device Type
  let deviceType = "Desktop";
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) {
    deviceType = "Tablet";
  } else if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile|wpdesktop/i.test(ua)) {
    deviceType = "Mobile";
  }

  // 2. Detect Operating System
  let os = "Unknown OS";
  if (ua.includes("windows nt 10.0") || ua.includes("windows nt 11.0")) os = "Windows 10/11";
  else if (ua.includes("windows nt 6.3")) os = "Windows 8.1";
  else if (ua.includes("windows nt 6.1")) os = "Windows 7";
  else if (ua.includes("windows")) os = "Windows";
  else if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ipod")) os = "iOS";
  else if (ua.includes("mac os x") || ua.includes("macintosh")) os = "macOS";
  else if (ua.includes("android")) os = "Android";
  else if (ua.includes("linux")) os = "Linux";
  else if (ua.includes("cros")) os = "Chrome OS";

  // 3. Detect Browser
  let browser = "Unknown Browser";
  if (ua.includes("edg/")) browser = "Microsoft Edge";
  else if (ua.includes("opr/") || ua.includes("opera/")) browser = "Opera";
  else if (ua.includes("chrome/") && !ua.includes("edg/")) browser = "Google Chrome";
  else if (ua.includes("safari/") && !ua.includes("chrome/") && !ua.includes("android")) browser = "Safari";
  else if (ua.includes("firefox/")) browser = "Mozilla Firefox";
  else if (ua.includes("postmanruntime")) browser = "Postman / API Client";

  return { browser, os, deviceType };
};

/**
 * Extracts normalized client IP address from request headers or socket.
 */
export const extractClientIp = (req) => {
  const forwarded = req.headers["x-forwarded-for"];
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || req.ip || "127.0.0.1";
};

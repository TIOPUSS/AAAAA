import type { Request } from 'express';

export function getBaseUrl(req?: Request): string {
  if (process.env.APP_BASE_URL) {
    return process.env.APP_BASE_URL.replace(/\/$/, '');
  }

  if (process.env.REPLIT_DOMAINS) {
    return `https://${process.env.REPLIT_DOMAINS.split(',')[0]}`;
  }

  if (process.env.REPLIT_DEV_DOMAIN) {
    return `https://${process.env.REPLIT_DEV_DOMAIN}`;
  }

  if (req?.headers?.host) {
    const protocol = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
    return `${protocol}://${req.headers.host}`;
  }

  const port = process.env.PORT || '5000';
  return `http://localhost:${port}`;
}

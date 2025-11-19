import { Request } from 'express';

/**
 * Extracts the real client IP address from various headers and request properties
 * Handles common proxy headers and IPv4/IPv6 formats
 */
export class IpExtractor {
  private static readonly PRIVATE_IP_RANGES = [
    // IPv4 private ranges
    /^10\./,
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
    /^192\.168\./,
    // IPv4 loopback
    /^127\./,
    // IPv6 private ranges
    /^fc00:/,
    /^fd/,
    // IPv6 loopback
    /^::1$/,
    // Link-local addresses
    /^fe80:/,
  ];

  /**
   * Extracts the real client IP address from the request
   * @param req Express request object
   * @param rawIp Raw IP from @Ip() decorator
   * @param allowPrivateIp Whether to allow private IPs (useful for development)
   * @returns Cleaned client IP or null if not available
   */
  static extract(
    req: Request,
    rawIp?: string,
    allowPrivateIp = false,
  ): string | null {
    // Try various headers in order of reliability
    const possibleIps = [
      // Cloudflare
      req.headers['cf-connecting-ip'],
      // Standard proxy headers
      this.extractForwardedFor(req.headers['x-forwarded-for']),
      // Real IP header
      req.headers['x-real-ip'],
      // Raw IP from request
      rawIp,
      // Direct connection IP
      req.socket?.remoteAddress,
    ]
      .map((ip) => this.cleanIp(ip))
      .filter((ip): ip is string => {
        if (!ip || ip === '0.0.0.0' || ip === '::' || ip === 'unknown') {
          return false;
        }

        // In development, we want to allow private IPs
        if (allowPrivateIp) {
          return true;
        }

        // In production, filter out private IPs
        return !this.isPrivateIp(ip);
      });

    return possibleIps[0] || null;
  }

  /**
   * Extracts the first public IP from x-forwarded-for header
   */
  private static extractForwardedFor(
    forwardedFor: string | string[] | undefined,
  ): string | undefined {
    if (!forwardedFor) return undefined;

    const ips = Array.isArray(forwardedFor)
      ? forwardedFor[0]
      : forwardedFor.split(',')[0];

    return ips?.trim();
  }

  /**
   * Cleans and normalizes an IP address
   */
  private static cleanIp(ip: unknown): string | undefined {
    if (!ip) return undefined;

    const cleaned = String(ip).trim();
    if (!cleaned || cleaned.toLowerCase() === 'unknown') return undefined;

    // Basic IPv4/IPv6 validation
    if (
      // IPv4
      /^(\d{1,3}\.){3}\d{1,3}$/.test(cleaned) ||
      // IPv6
      /^([0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}$/.test(cleaned)
    ) {
      return cleaned;
    }

    return undefined;
  }

  /**
   * Checks if an IP address is in a private range
   */
  private static isPrivateIp(ip: string): boolean {
    return this.PRIVATE_IP_RANGES.some((range) => range.test(ip));
  }
}

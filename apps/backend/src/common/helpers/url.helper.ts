export function buildFrontendUrl(path: string): string {
  const base = process.env.FRONTEND_URL || 'http://localhost:3000';
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

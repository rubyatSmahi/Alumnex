const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export default function sitemap() {
  return [
    { url: `${siteUrl}`, lastModified: new Date() },
    { url: `${siteUrl}/about`, lastModified: new Date() },
    { url: `${siteUrl}/events`, lastModified: new Date() },
    { url: `${siteUrl}/jobs`, lastModified: new Date() },
    { url: `${siteUrl}/alumni-directory`, lastModified: new Date() },
  ];
}
export const SITE_NAME = "ReSchool";
export const SITE_TAGLINE = "Research & Review England Secondary Schools";
export const SITE_DOMAIN = "reschool.uk";
export const DEFAULT_SITE_URL = "https://reschool.uk";

export const CONTACT_EMAILS = {
  contact: "contact@reschool.uk",
  hello: "hello@reschool.uk",
  data: "data@reschool.uk",
  press: "press@reschool.uk",
} as const;

export function getSiteUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (raw && /^https?:\/\//i.test(raw)) {
    return raw.replace(/\/+$/, "");
  }
  return DEFAULT_SITE_URL;
}

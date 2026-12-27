import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Match every path except API routes, Next internals, Vercel internals and static files.
  matcher: ["/((?!api|_next|_vercel|offline|og-photo|.*\\..*).*)"],
};

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@libsql/client"],
  outputFileTracingIncludes: { "/*": ["./drizzle/**"] },
};
export default createNextIntlPlugin("./src/i18n.ts")(nextConfig);

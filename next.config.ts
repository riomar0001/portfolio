import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
const bucket = process.env.SUPABASE_STORAGE_BUCKET ?? "portfolio-assets";

const nextConfig: NextConfig = {
  images: {
    // Only CMS uploads in our public bucket are optimised.
    remotePatterns: supabaseUrl
      ? [
          {
            protocol: supabaseUrl.protocol.replace(":", "") as "http" | "https",
            hostname: supabaseUrl.hostname,
            port: supabaseUrl.port,
            pathname: `/storage/v1/object/public/${bucket}/**`,
          },
        ]
      : [],
  },
  experimental: {
    serverActions: {
      // 4 MB image uploads + multipart overhead.
      bodySizeLimit: "5mb",
    },
  },
};

export default nextConfig;

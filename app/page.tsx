import { connection } from "next/server";
import { RiomarOS } from "@/components/os/RiomarOS";
import { getPortfolio } from "@/server/portfolio";

export default async function HomePage() {
  // Render per request (content comes from the CMS); the query itself is cached and tag-invalidated.
  await connection();
  const content = await getPortfolio();
  return <RiomarOS content={content} />;
}

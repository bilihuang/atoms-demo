import { notFound } from "next/navigation";
import { PublicApp } from "@/components/public/public-app";
import { isSlug } from "@/lib/validation";
import { getPublicAppData } from "@/lib/server/projects";

export const dynamic = "force-dynamic";

export default async function PublicAppPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isSlug(slug)) notFound();
  const app = await getPublicAppData(slug);
  if (!app) notFound();

  return <PublicApp slug={app.slug} html={app.html} />;
}

import { getPublicCreator } from "@/src/lib/public-creator";

export async function GET(_request: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const profile = await getPublicCreator(username.toLowerCase());
  const jpeg = profile?.profilePhoto?.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/)?.[1];
  if (!jpeg) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

  return new Response(Buffer.from(jpeg, "base64"), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" },
  });
}

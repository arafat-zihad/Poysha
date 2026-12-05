export async function GET(_request: Request, { params }: RouteContext<"/checkout/mock/return/[id]">) {
  const { id } = await params;
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) {
    return new Response(null, { status: 404 });
  }
  return new Response(null, {
    status: 303,
    headers: {
      Location: `/checkout/mock#${id}`,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export const POST = GET;

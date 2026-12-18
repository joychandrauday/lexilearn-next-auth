export async function GET() {
  const key = process.env.NEXT_PUBLIC_BING_VERIFICATION || process.env.BING_VERIFICATION_KEY || '';
  if (!key) {
    return new Response('Bing verification key not configured', { status: 404 });
  }
  const xml = `<?xml version="1.0"?>\n<users>\n\t<user>${key.replace(/[<>&"']/g, '')}</user>\n</users>\n`;
  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600',
    },
  });
}

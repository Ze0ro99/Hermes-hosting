import { NextRequest, NextResponse } from 'next/server';
import { readBoundedJsonObject } from '@/lib/bounded-json.mjs';

const MCP_TOOLS = [
  {
    name: 'decode_gematria_audit',
    description:
      'Experimental symbolic decoding output. It is not factual evidence, a threat assessment, or an operational signal.',
    inputSchema: {
      type: 'object',
      properties: {
        phrase: { type: 'string' },
        dayOffset: { type: 'number' },
      },
      required: ['phrase'],
    },
  },
  {
    name: 'simulate_pi_risk_bundle',
    description:
      'Experimental scenario simulation only. It is not a calibrated risk score, payment quote, or operational recommendation.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        threatCategory: { type: 'string' },
        severity: { type: 'number' },
        probabilityPct: { type: 'number' },
      },
      required: ['title'],
    },
  },
];

export async function GET() {
  return NextResponse.json({
    protocol: 'MCP tool discovery',
    status: 'read_only_discovery',
    paidExecution: 'disabled',
    settlement: 'not_implemented',
    tools: MCP_TOOLS,
    note:
      'Tool discovery is available, but paid tool execution and x402 settlement remain disabled until a trusted facilitator and server-side payment verification are implemented.',
  });
}

export async function POST(req: NextRequest) {
  const parsedBody = await readBoundedJsonObject(req, 4096);
  if (!parsedBody.ok) {
    return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  }
  const body = parsedBody.value as {
    jsonrpc?: unknown;
    id?: string | number | null;
    method?: unknown;
  };
  const validId = body.id === undefined || body.id === null ||
    typeof body.id === 'string' ||
    (typeof body.id === 'number' && Number.isFinite(body.id));
  if (body.jsonrpc !== '2.0' || typeof body.method !== 'string' || !validId) {
    return NextResponse.json(
      { error: 'A valid JSON-RPC 2.0 request is required.' },
      { status: 400 }
    );
  }

  if (body.method === 'tools/list') {
    return NextResponse.json({
      jsonrpc: '2.0',
      id: body.id ?? 1,
      result: { tools: MCP_TOOLS },
    });
  }

  if (body.method === 'tools/call') {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: body.id ?? null,
        error: {
          code: -32000,
          message:
            'Paid tool execution is disabled: no payment has been verified or settled.',
          data: { status: 'not_ready', settlement: 'not_implemented' },
        },
      },
      { status: 503 }
    );
  }

  return NextResponse.json(
    {
      jsonrpc: '2.0',
      id: body.id ?? null,
      error: { code: -32601, message: 'Method not found. Use tools/list or tools/call.' },
    },
    { status: 400 }
  );
}

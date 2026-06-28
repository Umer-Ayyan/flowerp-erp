import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const AuditSchema = z.object({
  fullName:        z.string().min(2, 'Full name is required').max(120),
  company:         z.string().min(1, 'Company name is required').max(200),
  email:           z.string().email('A valid email is required'),
  phone:           z.string().min(7, 'Phone number is required').max(30),
  country:         z.string().min(1, 'Country is required').max(100),
  industry:        z.string().min(1, 'Industry is required').max(100),
  companySize:     z.string().min(1, 'Company size is required').max(50),
  currentSoftware: z.string().max(200).optional().default(''),
  biggestChallenge:z.string().min(1, 'Please describe your biggest challenge').max(1000),
  notes:           z.string().max(2000).optional().default(''),
});

function errorResponse(status: number, message: string) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function POST(req: NextRequest) {
  // Parse body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, 'Invalid request body.');
  }

  // Validate
  const parsed = AuditSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.errors[0];
    return errorResponse(422, first.message || 'Validation failed.');
  }

  const data = parsed.data;

  // Read API key from server env — never exposed to browser
  const apiKey = process.env.FLOWERP_API_KEY;
  if (!apiKey) {
    console.error('[business-audit] FLOWERP_API_KEY is not set');
    return errorResponse(500, 'Service configuration error. Please try again later.');
  }

  // Forward to Suvora CRM
  let crmRes: Response;
  try {
    crmRes = await fetch('https://crm.suvora.tech/api/v1/integrations/flowerp/lead', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        full_name:         data.fullName,
        company:           data.company,
        email:             data.email,
        phone:             data.phone,
        country:           data.country,
        industry:          data.industry,
        company_size:      data.companySize,
        current_software:  data.currentSoftware,
        biggest_challenge: data.biggestChallenge,
        notes:             data.notes,
        source:            'flowerp-audit-form',
      }),
      // Abort if CRM takes longer than 10s
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err: unknown) {
    const isTimeout =
      err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    console.error('[business-audit] CRM fetch error:', err);
    return errorResponse(
      502,
      isTimeout
        ? 'The request timed out. Please try again.'
        : 'Could not reach the audit service. Please try again.',
    );
  }

  // Handle CRM response
  if (crmRes.status === 401) {
    console.error('[business-audit] CRM returned 401 — check FLOWERP_API_KEY');
    return errorResponse(500, 'Service configuration error. Please contact support.');
  }

  if (crmRes.status === 429) {
    return errorResponse(429, 'Too many requests. Please wait a moment and try again.');
  }

  if (crmRes.status === 422) {
    return errorResponse(422, 'Some information could not be processed. Please review your details.');
  }

  if (!crmRes.ok) {
    console.error('[business-audit] CRM error status:', crmRes.status);
    return errorResponse(500, 'Something went wrong on our end. Please try again shortly.');
  }

  return NextResponse.json(
    { success: true, message: 'Your audit request has been submitted! Our team will contact you within 24 hours.' },
    { status: 200 },
  );
}

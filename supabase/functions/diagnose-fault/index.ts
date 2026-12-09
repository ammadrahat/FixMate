// Supabase Edge Function: diagnose-fault
// Analyzes a fault description (and optional base64 image) using Gemini if configured,
// or falls back to a deterministic Rawalpindi/Islamabad PKR pricing estimator.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface DiagnosePayload {
  description?: string;
  imageBase64?: string;
  city?: string;
}

function heuristicDiagnose(description: string) {
  const text = (description || '').toLowerCase();
  if (text.includes('ac') || text.includes('cool') || text.includes('compressor') || text.includes('gas')) {
    return {
      category: 'AC & Cooling',
      suggestedTitle: 'AC Gas Refill & Cooling Inspection',
      urgency: 'Urgent',
      likelyPart: 'Capacitor / Refrigerant Gas / Drain Pipe',
      minPricePkr: 1500,
      maxPricePkr: 4500,
      advice: 'Turn off the AC breaker if ice is forming or water is dripping indoors.',
      source: 'estimator',
    };
  }
  if (text.includes('leak') || text.includes('pipe') || text.includes('tap') || text.includes('tank') || text.includes('motor') || text.includes('flush')) {
    return {
      category: 'Plumbing',
      suggestedTitle: 'Water Leak & Valve Repair',
      urgency: text.includes('burst') || text.includes('flood') ? 'Emergency' : 'Urgent',
      likelyPart: 'Angle Valve / PPRC Joint / Washer Seal',
      minPricePkr: 800,
      maxPricePkr: 2200,
      advice: 'Close the main angle valve or rooftop tank supply before the plumber arrives.',
      source: 'estimator',
    };
  }
  if (text.includes('spark') || text.includes('breaker') || text.includes('short') || text.includes('ups') || text.includes('fan') || text.includes('switch')) {
    return {
      category: 'Electrical Work',
      suggestedTitle: 'Short Circuit & Breaker Troubleshooting',
      urgency: text.includes('spark') || text.includes('burn') ? 'Emergency' : 'Urgent',
      likelyPart: 'MCB Breaker / Dimmer / Socket Module',
      minPricePkr: 700,
      maxPricePkr: 2500,
      advice: 'Keep the affected DB breaker switched OFF until inspected.',
      source: 'estimator',
    };
  }
  if (text.includes('geyser') || text.includes('heater') || text.includes('thermostat')) {
    return {
      category: 'Geyser & Heating',
      suggestedTitle: 'Geyser Thermostat & Burner Service',
      urgency: 'Urgent',
      likelyPart: 'Thermostat / Igniter / Gas Valve',
      minPricePkr: 1000,
      maxPricePkr: 2800,
      advice: 'If you smell gas, shut off the yellow gas cock immediately and ventilate.',
      source: 'estimator',
    };
  }
  if (text.includes('door') || text.includes('lock') || text.includes('cabinet') || text.includes('wood') || text.includes('hinge')) {
    return {
      category: 'Carpentry',
      suggestedTitle: 'Door Lock & Hinge Alignment',
      urgency: 'Standard',
      likelyPart: 'Hydraulic Hinge / Mortise Lock Cylinder',
      minPricePkr: 800,
      maxPricePkr: 2200,
      advice: 'Take a close-up photo of the lock cylinder so the carpenter brings matching spares.',
      source: 'estimator',
    };
  }
  if (text.includes('paint') || text.includes('damp') || text.includes('seep') || text.includes('wall')) {
    return {
      category: 'Painting',
      suggestedTitle: 'Wall Dampness & Patch Paint',
      urgency: 'Standard',
      likelyPart: 'Waterproofing Chemical / Wall Putty',
      minPricePkr: 2500,
      maxPricePkr: 7500,
      advice: 'Ensure any plumbing leak behind the wall is fixed before applying waterproof putty.',
      source: 'estimator',
    };
  }
  if (text.includes('clean') || text.includes('sofa') || text.includes('carpet') || text.includes('tank clean')) {
    return {
      category: 'Home Cleaning',
      suggestedTitle: 'Deep Home & Sofa Cleaning',
      urgency: 'Standard',
      likelyPart: 'Eco-Sanitizer & Extraction Wash',
      minPricePkr: 2000,
      maxPricePkr: 6000,
      advice: 'Clear small fragile items around the cleaning zone prior to arrival.',
      source: 'estimator',
    };
  }
  return {
    category: 'Custom Job',
    suggestedTitle: 'General Inspection & Custom Repair',
    urgency: 'Standard',
    likelyPart: 'To be confirmed on-site (Parts Approval protected)',
    minPricePkr: 1000,
    maxPricePkr: 3000,
    advice: 'Use Get Bids mode to compare quotes from nearby verified Ustads.',
    source: 'estimator',
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body: DiagnosePayload = await req.json();
    const geminiKey = Deno.env.get('GEMINI_API_KEY');

    if (geminiKey && (body.description || body.imageBase64)) {
      const parts: any[] = [
        {
          text: `You are FixMate AI, a home repair estimator for Rawalpindi & Islamabad, Pakistan.
Analyze the user's fault description and/or photo. Return ONLY valid JSON with keys:
category (one of: Plumbing, Electrical Work, AC & Cooling, Geyser & Heating, Masonry, Carpentry, Painting, Appliance Repair, Home Cleaning, Pest Control, Custom Job),
suggestedTitle (short 4-6 word title),
urgency (Emergency | Urgent | Standard),
likelyPart (short string),
minPricePkr (number),
maxPricePkr (number),
advice (1 short safety tip).
User city: ${body.city || 'Rawalpindi'}. Description: ${body.description || 'See attached photo.'}`,
        },
      ];
      if (body.imageBase64) {
        parts.push({
          inline_data: { mime_type: 'image/jpeg', data: body.imageBase64 },
        });
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts }] }),
        }
      );

      if (res.ok) {
        const json = await res.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const cleaned = rawText.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        return new Response(JSON.stringify({ ...parsed, source: 'gemini' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const fallback = heuristicDiagnose(body.description || '');
    return new Response(JSON.stringify(fallback), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const fallback = heuristicDiagnose('');
    return new Response(JSON.stringify({ ...fallback, error: String(err) }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

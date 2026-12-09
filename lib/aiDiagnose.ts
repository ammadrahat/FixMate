import { supabase } from '@/lib/supabase';
import { AIDiagnosisResult } from '@/types';

export function localEstimateFault(description: string): AIDiagnosisResult {
  const text = (description || '').toLowerCase();

  if (text.includes('ac') || text.includes('cool') || text.includes('compressor') || text.includes('gas')) {
    return {
      category: 'AC & Cooling',
      suggestedTitle: 'AC Gas Refill & Cooling Inspection',
      urgency: 'Urgent',
      likelyPart: 'Capacitor / Refrigerant Gas / Drain Pipe',
      minPricePkr: 1500,
      maxPricePkr: 4500,
      advice: 'Switch off the AC breaker if ice is forming or water is dripping indoors.',
      source: 'local-estimator',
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
      source: 'local-estimator',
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
      source: 'local-estimator',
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
      source: 'local-estimator',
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
      advice: 'Attach a close-up photo of the lock cylinder so the carpenter brings matching spares.',
      source: 'local-estimator',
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
      source: 'local-estimator',
    };
  }
  if (text.includes('clean') || text.includes('sofa') || text.includes('carpet')) {
    return {
      category: 'Home Cleaning',
      suggestedTitle: 'Deep Home & Sofa Cleaning',
      urgency: 'Standard',
      likelyPart: 'Eco-Sanitizer & Extraction Wash',
      minPricePkr: 2000,
      maxPricePkr: 6000,
      advice: 'Clear fragile items around the cleaning area prior to arrival.',
      source: 'local-estimator',
    };
  }
  if (text.includes('termite') || text.includes('pest') || text.includes('cockroach') || text.includes('bug')) {
    return {
      category: 'Pest Control',
      suggestedTitle: 'Targeted Pest & Termite Treatment',
      urgency: 'Standard',
      likelyPart: 'Odorless Termiticide / Gel Bait',
      minPricePkr: 2500,
      maxPricePkr: 6500,
      advice: 'Cover food items and keep pets away for 2 hours after spray.',
      source: 'local-estimator',
    };
  }
  return {
    category: 'Custom Job',
    suggestedTitle: 'General Inspection & Custom Repair',
    urgency: 'Standard',
    likelyPart: 'Confirmed on-site (Protected by Spare-Parts Approval)',
    minPricePkr: 1000,
    maxPricePkr: 3000,
    advice: 'Use Get Bids mode to compare quotes from verified Ustads near you.',
    source: 'local-estimator',
  };
}

export async function diagnoseFault(params: {
  description: string;
  imageBase64?: string | null;
  city?: string;
}): Promise<AIDiagnosisResult> {
  try {
    const { data, error } = await supabase.functions.invoke('diagnose-fault', {
      body: {
        description: params.description,
        imageBase64: params.imageBase64 || undefined,
        city: params.city || 'Rawalpindi',
      },
    });
    if (!error && data && data.category) {
      return data as AIDiagnosisResult;
    }
  } catch {
    // Fall back to local estimator
  }
  return localEstimateFault(params.description);
}

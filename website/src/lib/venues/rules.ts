/**
 * Admin "Booking rules" toggles per venue (§6, web page 34).
 * TODO(backend): read from the venue's booking rules; these are the mock values.
 */
export type VenueRules = {
  /** "Allow booking transfer": the player shown on the ticket can be changed. */
  allowTransfer: boolean;
};

const RULES: Record<string, VenueRules> = {
  'ambattur-sports-complex': { allowTransfer: true },
};

export function venueRules(venueId: string): VenueRules {
  return RULES[venueId] ?? { allowTransfer: false };
}

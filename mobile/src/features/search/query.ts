import { SPORT_CODES, type SportCode } from '@/features/profile/types';
import type { DayPart } from '@/features/venues/availability';

export type When = 'today' | 'tomorrow' | 'weekend' | 'nextWeek';
export type SportFilter = SportCode | 'all';

export type SearchFilters = {
  sport: SportFilter;
  when: When;
  part: DayPart | 'any';
};

export const DEFAULT_FILTERS: SearchFilters = { sport: 'all', when: 'today', part: 'any' };

/** Words that set a filter instead of matching names: "Badminton evening", "Chess Saturday" (screen 15). */
const SPORT_WORDS: Record<string, SportCode> = {
  badminton: 'badminton',
  shuttle: 'badminton',
  table: 'table_tennis',
  tennis: 'table_tennis',
  tt: 'table_tennis',
  'ping-pong': 'table_tennis',
  pingpong: 'table_tennis',
  chess: 'chess',
  boxing: 'boxing',
  இறகுப்பந்து: 'badminton',
  மேசைப்பந்து: 'table_tennis',
  சதுரங்கம்: 'chess',
  குத்துச்சண்டை: 'boxing',
};
const PART_WORDS: Record<string, DayPart> = {
  morning: 'morning',
  afternoon: 'afternoon',
  evening: 'evening',
  night: 'evening',
  காலை: 'morning',
  மதியம்: 'afternoon',
  மாலை: 'evening',
};
const WHEN_WORDS: Record<string, When> = {
  today: 'today',
  tonight: 'today',
  tomorrow: 'tomorrow',
  weekend: 'weekend',
  next: 'nextWeek',
  saturday: 'weekend',
  sunday: 'weekend',
  sat: 'weekend',
  sun: 'weekend',
  இன்று: 'today',
  நாளை: 'tomorrow',
  சனி: 'weekend',
  ஞாயிறு: 'weekend',
};
/** Filler words that should not have to match a venue name. */
const STOP_WORDS = new Set(['in', 'at', 'near', 'this', 'the', 'week', 'court', 'courts', 'venue', 'venues', 'slot', 'slots']);

export type ParsedQuery = Partial<SearchFilters> & { words: string[] };

export function parseQuery(query: string): ParsedQuery {
  const parsed: ParsedQuery = { words: [] };
  for (const word of query.toLocaleLowerCase().split(/[\s,·]+/).filter(Boolean)) {
    if (SPORT_WORDS[word]) parsed.sport = SPORT_WORDS[word];
    else if (PART_WORDS[word]) parsed.part = PART_WORDS[word];
    else if (WHEN_WORDS[word]) parsed.when = WHEN_WORDS[word];
    else if (!STOP_WORDS.has(word)) parsed.words.push(word);
  }
  return parsed;
}

/** Filters typed into the query win over the chips only where the chip is still on its default. */
export function effectiveFilters(chips: SearchFilters, parsed: ParsedQuery): SearchFilters {
  return {
    sport: chips.sport !== 'all' ? chips.sport : (parsed.sport ?? 'all'),
    when: chips.when !== 'today' ? chips.when : (parsed.when ?? 'today'),
    part: chips.part !== 'any' ? chips.part : (parsed.part ?? 'any'),
  };
}

/** Every remaining word must appear in one of the names (venue, area, ward). */
export function matchesWords(words: string[], haystack: string[]): boolean {
  const text = haystack.join(' ').toLocaleLowerCase();
  return words.every((w) => text.includes(w));
}

export function isSportFilter(value: unknown): value is SportFilter {
  return value === 'all' || SPORT_CODES.includes(value as SportCode);
}

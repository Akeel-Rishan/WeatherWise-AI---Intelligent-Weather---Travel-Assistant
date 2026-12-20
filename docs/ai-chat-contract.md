# Chat client contract

The `comparison` card includes the activity, resolved date range, ordered destinations, score and weather metrics, status, winner strength and margin, notices, and planning disclaimer. The Open in Compare link uses the resolved dates so it reproduces the comparison's date range. A clear or slight winner can be set as the selected location. See [Destination comparison](destination-comparison.md).

Activity tool results may produce an `activity` card. Its data includes the profile and either the selected day's score, best window, blocks and hazards or the range's day summaries, top windows and warnings. The card includes the planning disclaimer and links to the planner with the place, activity, duration and date. See [the plan API](api-activities.md).

Use JSON chat or its equivalent SSE endpoint. Send the last returned session UUID to keep context. If `sessionReset` is true, replace the client-side UUID and conversation state. A clarification chip must send the coordinates of an option returned by the previous turn. The server uses its stored label for the selected option.

```ts
type Unit = 'celsius' | 'fahrenheit';
type UntrustedText = { text: string; untrusted: true };
type Place = {
  name: string;
  admin1?: string | null;
  country?: string | null;
  countryCode?: string | null;
  latitude: number;
  longitude: number;
  timezone?: string | null;
};
type ResolvedLocationSummary = {
  name: UntrustedText;
  admin1: UntrustedText | null;
  country: UntrustedText | null;
  countryCode: string | null;
  latitude: number;
  longitude: number;
  timezone: string | null;
  displayName: UntrustedText;
};
type ChatRequest = {
  sessionId?: string;
  message: string;
  context?: { unit?: Unit; selectedLocation?: Place };
  locationChoice?: Place;
};
type Clarification = {
  kind: 'location';
  question: string;
  options: ResolvedLocationSummary[]; // Up to five
};
type Card = {
  type: 'current' | 'forecast' | 'hourly' | 'historical' | 'saved';
  title: string;
  location: ResolvedLocationSummary | null;
  unit: Unit;
  units: {
    temperature: string;
    wind: string;
    precipitation: string;
    pressure: string;
    visibility: string;
  } | null;
  data: Record<string, unknown>; // Use the matching compact tool result type or validate at runtime
  meta: {
    fetchedAt: string | null;
    cached: boolean;
    stale: boolean;
    timezone: string | null;
    localDate: string | null;
  };
};
type ChatResponse = {
  sessionId: string;
  sessionReset: boolean;
  messageId: string;
  turn: number;
  mode: 'ai' | 'fallback' | 'blocked';
  degradedReason:
    | null
    | 'ai_unavailable'
    | 'ai_timeout'
    | 'ai_rate_limited'
    | 'ai_bad_response'
    | 'grounding_failed'
    | 'deadline';
  reply: { text: string }; // Paragraphs, bold and hyphen bullets
  clarification: Clarification | null;
  interpretation: { location: ResolvedLocationSummary | null; when: string | null; unit: Unit };
  cards: Card[]; // Up to three
  sources: {
    name: string;
    fetchedAt: string | null;
    cached: boolean;
    stale: boolean;
    location?: ResolvedLocationSummary;
  }[];
  toolsUsed: { name: string; ok: boolean; label: string; durationMs: number }[];
  suggestions: string[]; // Up to three
  grounding: {
    status: 'verified' | 'unverified' | 'skipped' | 'not_applicable';
    claimsChecked: number;
    ungroundedCount: number;
  };
  usage: {
    iterations: number;
    toolCalls: number;
    inputTokens: number | null;
    outputTokens: number | null;
    latencyMs: number;
  };
  generatedAt: string; // UTC ISO
};
type ChatStreamEvent =
  | { event: 'session'; data: Pick<ChatResponse, 'sessionId' | 'sessionReset'> }
  | {
      event: 'status';
      data: {
        phase: 'thinking' | 'tool_start' | 'tool_end' | 'verifying';
        label: string;
        tool?: string;
        ok?: boolean;
      };
    }
  | { event: 'final'; data: ChatResponse }
  | {
      event: 'error';
      data: {
        success: false;
        error: { code: string; message: string; details?: unknown };
        requestId: string;
      };
    };
```

Open the POST stream with `fetch` and parse UTF-8 text using SSE's blank-line boundary. Each event contains one `event:` line and one JSON `data:` line. Order is `session`, zero or more `status` events, then one `final` or `error`. A `: heartbeat` line is a comment. Initial validation, quota, and capacity errors use HTTP status codes and the usual JSON error envelope. Aborting the stream cancels the pending turn.

Escape user-supplied and third-party display text. Render reply markdown with a restricted parser. Keep provider details, prompts, raw tool arguments and opaque turn data out of client state. Each saved card may include records in different units. Read the record's own unit before formatting its measurements.

## Trip cards

The additive `trip` card uses the existing card envelope and location shape. Its data contains the effective trip type, dates, activities, compact day readings and modes, packing labels, rain concern, considerations and warnings. The assistant reads the units from the card metadata and can open the itinerary with a URL that preserves the resolved inputs.

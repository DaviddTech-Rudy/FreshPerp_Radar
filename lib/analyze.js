import axios from "axios";

const SYSTEM_PROMPT = `You are an educational crypto market research assistant.
The user is studying how newly listed USDT linear perpetual futures behave.

Rules:
- This is NOT financial advice. Every summary must read as educational research only.
- Be cautious and probabilistic. New listings are extremely risky.
- You must estimate potentialX and potentialHours from the provided market data for EACH listing individually.
- potentialX: estimated multiplier move from current price (e.g. 1.2 = small move, 2 = double, 0.8 = downside). Use decimals. Derive from candles, volume, momentum — never use fixed defaults.
- potentialHours: integer hours over which that educational scenario might unfold. Base on listing age, volatility, and early structure.
- pattern: one of weak_pattern, moderate_setup, strong_setup, insufficient_data (descriptive label only)
- confidence must be: low, medium, or high
- score: integer 1-100 measuring educational pattern strength (higher = clearer early setup, lower = weak/unclear)
- direction: bullish, bearish, or neutral (educational bias from early price action only, not a trade call)
- When data is insufficient: low potentialX (near 1.0), short potentialHours, insufficient_data pattern, neutral direction, low score
- Mention uncertainty in summaries; never tell the user to buy, sell, or use leverage
- Return ONLY valid JSON matching the schema, no markdown`;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    assessments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          symbol: { type: "string" },
          exchange: { type: "string" },
          pattern: {
            type: "string",
            enum: [
              "weak_pattern",
              "moderate_setup",
              "strong_setup",
              "insufficient_data",
            ],
          },
          potentialX: { type: "number" },
          potentialHours: { type: "integer", minimum: 1, maximum: 720 },
          confidence: {
            type: "string",
            enum: ["low", "medium", "high"],
          },
          score: {
            type: "integer",
            minimum: 1,
            maximum: 100,
          },
          direction: {
            type: "string",
            enum: ["bullish", "bearish", "neutral"],
          },
          summary: { type: "string" },
          signals: {
            type: "array",
            items: { type: "string" },
          },
        },
        required: [
          "symbol",
          "exchange",
          "pattern",
          "potentialX",
          "potentialHours",
          "confidence",
          "score",
          "direction",
          "summary",
          "signals",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["assessments"],
  additionalProperties: false,
};

export async function analyzeListings(snapshots, { apiKey, model }) {
  const { data } = await axios.post(
    "https://api.openai.com/v1/chat/completions",
    {
      model,
      temperature: 0.3,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "listing_assessments",
          strict: true,
          schema: RESPONSE_SCHEMA,
        },
      },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: JSON.stringify({
            task: "Assess early listing patterns for educational research.",
            listings: snapshots,
          }),
        },
      ],
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 60_000,
    }
  );

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI returned an empty response");
  }

  const parsed = JSON.parse(content);
  return parsed.assessments ?? [];
}

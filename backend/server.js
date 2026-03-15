import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Validate API key on startup
if (!process.env.GEMINI_API_KEY) {
  console.error('ERROR: GEMINI_API_KEY is not set in .env file');
  console.error('Copy .env.example to .env and add your key from https://aistudio.google.com/app/apikey');
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', message: 'ICSS AI backend is running' });
});

/**
 * POST /api/ai/insights
 * Accepts a summarized stats snapshot from the frontend.
 * Returns AI-generated summary, trends, and recommendations.
 */
app.post('/api/ai/insights', async (req, res) => {
  try {
    const stats = req.body;

    if (!stats || typeof stats !== 'object') {
      return res.status(400).json({ error: 'Request body must be a valid stats object' });
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `You are an AI assistant for a university sports equipment borrowing management system.

You have been given REAL, summarized data from the system's live database. Your job is to analyze this data and provide useful insights for the admin.

CRITICAL RULES:
- Use ONLY the numbers and facts from the data provided below.
- Do NOT invent, guess, or fabricate any statistics.
- If a specific piece of information is not present in the data, say "not available in provided data".
- Keep language concise, professional, and presentation-friendly.
- Tone should be suitable for a university department admin report.

DATA FROM SYSTEM:
${JSON.stringify(stats, null, 2)}

Analyze this data and respond with ONLY valid JSON in this exact format (no markdown, no code blocks, just raw JSON):
{
  "summary": "2-3 sentence factual overview of the current borrowing situation based strictly on the provided data",
  "trends": [
    "Trend observation 1 based on the data",
    "Trend observation 2 based on the data",
    "Trend observation 3 based on the data"
  ],
  "recommendations": [
    "Actionable recommendation 1 based on the data",
    "Actionable recommendation 2 based on the data",
    "Actionable recommendation 3 based on the data"
  ]
}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    // Strip markdown code fences if Gemini wraps the JSON
    const clean = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

    let parsed;
    try {
      parsed = JSON.parse(clean);
    } catch {
      // Try to extract JSON object from response
      const jsonMatch = clean.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('AI returned an unreadable response. Please try again.');
      }
      parsed = JSON.parse(jsonMatch[0]);
    }

    // Validate shape
    if (!parsed.summary || !Array.isArray(parsed.trends) || !Array.isArray(parsed.recommendations)) {
      throw new Error('AI response was missing required fields.');
    }

    res.json(parsed);
  } catch (error) {
    console.error('[/api/ai/insights] Error:', error.message);
    res.status(500).json({
      error: 'Failed to generate insights',
      details: error.message,
    });
  }
});

/**
 * POST /api/ai/chat
 * Accepts a user question and a summarized data snapshot.
 * Returns a grounded answer based only on the provided data.
 */
app.post('/api/ai/chat', async (req, res) => {
  try {
    const { question, snapshot } = req.body;

    if (!question || typeof question !== 'string') {
      return res.status(400).json({ error: '"question" must be a non-empty string' });
    }
    if (!snapshot || typeof snapshot !== 'object') {
      return res.status(400).json({ error: '"snapshot" must be a valid data object' });
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `You are an AI assistant for a university sports equipment borrowing management system.

An admin is asking you a question about the system's borrowing data. You must answer using ONLY the data snapshot provided below.

CRITICAL RULES:
- Answer using ONLY the information available in the data snapshot below.
- Do NOT guess, assume, or invent any numbers or facts.
- If the answer cannot be found in the data, say: "This information is not available in the provided data."
- Be concise and direct. 2-4 sentences maximum.
- Use specific numbers from the data when they are relevant to the answer.
- Do not say things like "Based on the data provided" - just answer directly.

DATA SNAPSHOT:
${JSON.stringify(snapshot, null, 2)}

ADMIN QUESTION: ${question}

Answer:`;

    const result = await model.generateContent(prompt);
    const answer = result.response.text().trim();

    res.json({ answer });
  } catch (error) {
    console.error('[/api/ai/chat] Error:', error.message);
    res.status(500).json({
      error: 'Failed to get answer',
      details: error.message,
    });
  }
});

const PORT = parseInt(process.env.PORT || '3001', 10);
app.listen(PORT, () => {
  console.log(`\n✅ ICSS AI backend running on http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/health`);
  console.log(`   Insights:     POST http://localhost:${PORT}/api/ai/insights`);
  console.log(`   Chat:         POST http://localhost:${PORT}/api/ai/chat\n`);
});

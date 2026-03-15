/**
 * aiClient.ts
 * Fetch wrapper for the ICSS AI backend (http://localhost:3001).
 * Sends summarized Dexie stats to the backend which calls Gemini.
 */

const BACKEND_URL = 'http://localhost:3001';

export interface InsightsResponse {
  summary: string;
  trends: string[];
  recommendations: string[];
}

export interface ChatResponse {
  answer: string;
}

/**
 * Send a summarized stats object to the backend.
 * The backend will pass it to Gemini and return structured insights.
 */
export async function sendInsightsRequest(
  stats: object
): Promise<InsightsResponse> {
  let response: Response;

  try {
    response = await fetch(`${BACKEND_URL}/api/ai/insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stats),
    });
  } catch {
    throw new Error(
      'Cannot reach the AI backend. Make sure it is running: cd backend && npm start'
    );
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({
      error: `Server returned ${response.status}`,
    }));
    throw new Error(body.error || body.details || `Server error ${response.status}`);
  }

  return response.json() as Promise<InsightsResponse>;
}

/**
 * Send a user question plus a full data snapshot to the backend.
 * The backend grounds the answer in the snapshot via Gemini.
 */
export async function sendChatRequest(
  question: string,
  snapshot: object
): Promise<ChatResponse> {
  let response: Response;

  try {
    response = await fetch(`${BACKEND_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, snapshot }),
    });
  } catch {
    throw new Error(
      'Cannot reach the AI backend. Make sure it is running: cd backend && npm start'
    );
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({
      error: `Server returned ${response.status}`,
    }));
    throw new Error(body.error || body.details || `Server error ${response.status}`);
  }

  return response.json() as Promise<ChatResponse>;
}

import { useState } from 'react';
import { Sparkles, TrendingUp, Lightbulb, RefreshCw, AlertCircle } from 'lucide-react';
import { Card } from './Card';
import { Button } from './Button';
import { getDashboardSnapshot } from '../lib/aiAnalytics';
import { sendInsightsRequest, InsightsResponse } from '../lib/aiClient';

export function AIInsightsCard() {
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerateInsights() {
    setLoading(true);
    setError(null);

    try {
      const snapshot = await getDashboardSnapshot();
      const result = await sendInsightsRequest(snapshot);
      setInsights(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to generate insights. Make sure the AI backend is running.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {/* Header row */}
      <div className="flex items-center justify-between mb-2 sm:mb-3">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600 dark:text-purple-400" />
          <h3 className="text-sm sm:text-base md:text-lg font-bold text-gray-900 dark:text-white">
            AI Insights
          </h3>
        </div>

        <Button
          size="sm"
          variant={insights ? 'secondary' : 'primary'}
          onClick={handleGenerateInsights}
          disabled={loading}
        >
          {loading ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span className="hidden xs:inline ml-1">Analyzing...</span>
            </>
          ) : insights ? (
            <>
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden xs:inline ml-1">Refresh</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span className="ml-1">Generate Insights</span>
            </>
          )}
        </Button>
      </div>

      <Card>
        {/* Empty / initial state */}
        {!insights && !loading && !error && (
          <div className="py-8 text-center">
            <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-6 h-6 text-purple-600 dark:text-purple-400" />
            </div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              AI-Powered Analysis
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 max-w-xs mx-auto">
              Generate insights from your real borrowing data — summaries, trends, and
              recommendations.
            </p>
          </div>
        )}

        {/* Loading state */}
        {loading && (
          <div className="py-8 text-center">
            <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-6 h-6 text-purple-600 dark:text-purple-400 animate-pulse" />
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Analyzing your borrowing data...
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              This may take a few seconds
            </p>
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="py-4">
            <div className="flex items-start gap-3 bg-red-50 dark:bg-red-900/20 rounded-lg p-3 border border-red-200 dark:border-red-700">
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                  Could not connect to AI backend
                </p>
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{error}</p>
                <p className="text-xs text-red-500 dark:text-red-500 mt-2">
                  Make sure the backend is running:{' '}
                  <code className="font-mono bg-red-100 dark:bg-red-900/40 px-1 rounded">
                    cd backend && npm start
                  </code>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Results */}
        {insights && !loading && (
          <div className="space-y-4">
            {/* Summary */}
            <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-purple-700 dark:text-purple-300 mb-1">
                    Summary
                  </p>
                  <p className="text-sm text-purple-800 dark:text-purple-200 leading-relaxed">
                    {insights.summary}
                  </p>
                </div>
              </div>
            </div>

            {/* Trends */}
            {insights.trends.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                    Trends
                  </p>
                </div>
                <ul className="space-y-2">
                  {insights.trends.map((trend, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-5 h-5 flex-shrink-0 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full text-xs font-bold flex items-center justify-center mt-0.5">
                        {i + 1}
                      </span>
                      <p className="text-sm text-gray-700 dark:text-gray-300">{trend}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Recommendations */}
            {insights.recommendations.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <Lightbulb className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                  <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                    Recommendations
                  </p>
                </div>
                <ul className="space-y-2">
                  {insights.recommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-5 h-5 flex-shrink-0 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-full text-xs font-bold flex items-center justify-center mt-0.5">
                        {i + 1}
                      </span>
                      <p className="text-sm text-gray-700 dark:text-gray-300">{rec}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

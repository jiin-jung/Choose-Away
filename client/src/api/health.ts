export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
}

export async function fetchServerHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health');
  if (!response.ok) {
    throw new Error(`Health check failed: ${response.status}`);
  }
  return (await response.json()) as HealthResponse;
}

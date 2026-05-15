export const isMockFallbackEnabled = process.env.ENABLE_MOCK_FALLBACK === "true";

export async function withDbFallback<T>(operation: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isMockFallbackEnabled) {
      throw error;
    }
    console.warn("[services] 数据库访问失败，回退到 mock 数据。", error);
    return fallback();
  }
}

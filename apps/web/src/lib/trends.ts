const NAVER_CLIENT_ID = process.env.NAVER_CLIENT_ID;
const NAVER_CLIENT_SECRET = process.env.NAVER_CLIENT_SECRET;

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash &= hash;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1_103_515_245 + 12_345) & 0x7f_ff_ff_ff;
    return s / 0x7f_ff_ff_ff;
  };
}

function getDailySeed(): number {
  const now = new Date();
  return (
    now.getFullYear() * 10_000 + (now.getMonth() + 1) * 100 + now.getDate()
  );
}

export interface NaverTrendResult {
  title: string;
  data: { period: string; ratio: number }[];
}

export interface TrendData {
  keyword: string;
  currentInterest: number;
  previousInterest: number;
  changePercent: number;
  history: { date: string; value: number; estimated?: boolean }[];
}

export type TrendPeriod = "15M" | "1H" | "4H" | "1D" | "1W" | "1M";

interface CachedMetrics {
  soldOutRate: number;
  waitTime: number;
  instaCount: number;
  celebMentions: number;
}

async function getCachedMetrics(): Promise<CachedMetrics | null> {
  try {
    const { supabase } = await import("./supabase");
    const { data, error } = await supabase
      .from("metrics_cache")
      .select("*")
      .eq("id", "global")
      .gt("expires_at", new Date().toISOString())
      .single();

    if (error || !data) {
      return null;
    }

    return {
      soldOutRate: data.sold_out_rate,
      waitTime: data.wait_time,
      instaCount: data.insta_count,
      celebMentions: data.celeb_mentions,
    };
  } catch {
    return null;
  }
}

async function cacheMetrics(metrics: CachedMetrics): Promise<void> {
  try {
    const { supabaseAdmin } = await import("./supabase");
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    await supabaseAdmin.from("metrics_cache").upsert({
      id: "global",
      sold_out_rate: metrics.soldOutRate,
      wait_time: metrics.waitTime,
      insta_count: metrics.instaCount,
      celeb_mentions: metrics.celebMentions,
      created_at: new Date().toISOString(),
      expires_at: expiresAt,
    });
  } catch (error) {
    console.error("Failed to cache metrics:", error);
  }
}

export async function fetchCachedMetrics(
  forceRefresh = false
): Promise<CachedMetrics> {
  if (!forceRefresh) {
    const cached = await getCachedMetrics();
    if (cached) {
      console.log("Using Supabase cached metrics");
      return cached;
    }
  }

  console.log(`Fetching fresh metrics${forceRefresh ? " (forced)" : ""}`);
  const [soldOutRate, waitTime, instaCount, celebMentions] = await Promise.all([
    fetchSoldOutRate(),
    fetchAverageWaitTime(),
    fetchInstagramHashtagCount("두쫀쿠"),
    fetchCelebMentions(),
  ]);

  const metrics = { soldOutRate, waitTime, instaCount, celebMentions };

  await cacheMetrics(metrics);

  return metrics;
}

async function getCachedTrends(
  keywords: string[],
  period: TrendPeriod
): Promise<TrendData[] | null> {
  try {
    const { supabase } = await import("./supabase");
    const { data, error } = await supabase
      .from("trends_cache")
      .select("*")
      .in("keyword", keywords)
      .eq("period", period)
      .gt("expires_at", new Date().toISOString());

    if (error || !data || data.length === 0) {
      return null;
    }

    if (data.length < keywords.length) {
      return null;
    }

    return data.map((item) => ({
      keyword: item.keyword,
      currentInterest: item.current_interest,
      previousInterest: item.previous_interest,
      changePercent: item.change_percent,
      history: item.history || [],
    }));
  } catch {
    return null;
  }
}

async function cacheTrends(
  trends: TrendData[],
  period: TrendPeriod
): Promise<void> {
  try {
    const { supabaseAdmin } = await import("./supabase");

    const expiresIn =
      period === "15M"
        ? 5
        : period === "1H"
          ? 15
          : period === "4H"
            ? 30
            : period === "1D"
              ? 15
              : period === "1W"
                ? 60
                : 180;
    const expiresAt = new Date(
      Date.now() + expiresIn * 60 * 1000
    ).toISOString();

    for (const trend of trends) {
      await supabaseAdmin.from("trends_cache").upsert(
        {
          keyword: trend.keyword,
          period,
          current_interest: trend.currentInterest,
          previous_interest: trend.previousInterest,
          change_percent: trend.changePercent,
          history: trend.history,
          created_at: new Date().toISOString(),
          expires_at: expiresAt,
        },
        { onConflict: "keyword,period" }
      );
    }
  } catch (error) {
    console.error("Failed to cache trends:", error);
  }
}

async function generateIntradayData(
  keywords: string[],
  period: "15M" | "1H" | "4H" | "1D"
): Promise<TrendData[]> {
  const weeklyData = await fetchFromNaverAPI(keywords, "1W");

  const now = new Date();
  const periodConfig = {
    "15M": { points: 24, intervalMinutes: 15 },
    "1H": { points: 24, intervalMinutes: 60 },
    "4H": { points: 18, intervalMinutes: 240 },
    "1D": { points: 24, intervalMinutes: 60 },
  };

  const config = periodConfig[period];

  return keywords.map((keyword, _idx) => {
    const dailyTrend = weeklyData?.find((d) => d.keyword === keyword);
    const baseValue = dailyTrend?.currentInterest || 50;
    const dailyChange = dailyTrend?.changePercent || 0;

    const hourSeed = Math.floor(
      now.getTime() / (config.intervalMinutes * 60 * 1000)
    );
    const keywordSeed = hashString(keyword) + hourSeed;
    const _random = seededRandom(keywordSeed);

    const getTimeWeight = (date: Date): number => {
      const hour = date.getHours();
      if (hour >= 11 && hour <= 13) {
        return 1.3;
      }
      if (hour >= 17 && hour <= 19) {
        return 1.4;
      }
      if (hour >= 21 && hour <= 23) {
        return 1.2;
      }
      if (hour >= 0 && hour <= 6) {
        return 0.5;
      }
      return 1.0;
    };

    const history: { date: string; value: number }[] = [];
    let value = baseValue * 0.9;

    for (let i = config.points - 1; i >= 0; i--) {
      const pointTime = new Date(
        now.getTime() - i * config.intervalMinutes * 60 * 1000
      );
      const pointSeed = hashString(
        keyword + pointTime.toISOString().slice(0, 16)
      );
      const pointRandom = seededRandom(pointSeed);

      const timeWeight = getTimeWeight(pointTime);
      const trendDirection = dailyChange > 0 ? 1 : dailyChange < 0 ? -1 : 0;
      const volatility = period === "15M" ? 3 : period === "1H" ? 5 : 8;

      value +=
        trendDirection * 0.3 * timeWeight + (pointRandom() - 0.5) * volatility;
      value = Math.max(5, Math.min(100, value));

      let dateStr: string;
      if (period === "15M" || period === "1H" || period === "1D") {
        dateStr = `${pointTime.getHours().toString().padStart(2, "0")}:${pointTime.getMinutes().toString().padStart(2, "0")}`;
      } else {
        dateStr = `${(pointTime.getMonth() + 1).toString().padStart(2, "0")}/${pointTime.getDate().toString().padStart(2, "0")} ${pointTime.getHours().toString().padStart(2, "0")}:00`;
      }

      history.push({
        date: dateStr,
        value: Math.round(value),
      });
    }

    const lastValue = history.at(-1)?.value || baseValue;
    const compareIdx = Math.floor(config.points / 3);
    const compareValue = history.at(1 + compareIdx)?.value || lastValue;
    const changePercent =
      compareValue > 0 ? ((lastValue - compareValue) / compareValue) * 100 : 0;

    return {
      keyword,
      currentInterest: lastValue,
      previousInterest: compareValue,
      changePercent: Math.round(changePercent * 100) / 100,
      history,
    };
  });
}

function fillMissingDays(
  history: { date: string; value: number; estimated?: boolean }[],
  keyword: string
): { date: string; value: number; estimated: boolean }[] {
  if (history.length === 0) {
    return [];
  }

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  console.log(
    `[fillMissingDays] ${keyword}: today=${todayStr}, lastDate=${history.at(-1)?.date}`
  );

  const lastEntry = history.at(-1);
  if (!lastEntry) {
    return history.map((h) => ({ ...h, estimated: h.estimated ?? false }));
  }

  const lastDateStr = lastEntry.date;

  if (lastDateStr >= todayStr) {
    return history.map((h) => ({ ...h, estimated: h.estimated ?? false }));
  }

  const [lastYear, lastMonth, lastDay] = lastDateStr.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = todayStr.split("-").map(Number);

  const lastDate = new Date(lastYear!, lastMonth! - 1, lastDay!);
  const today = new Date(todayYear!, todayMonth! - 1, todayDay!);

  const diffDays = Math.round(
    (today.getTime() - lastDate.getTime()) / (24 * 60 * 60 * 1000)
  );

  if (diffDays <= 0) {
    return history.map((h) => ({ ...h, estimated: h.estimated ?? false }));
  }

  const recentValues = history.slice(-7).map((h) => h.value);
  const avgValue =
    recentValues.reduce((a, b) => a + b, 0) / recentValues.length;

  const recent3 = history.slice(-3).map((h) => h.value);
  const trend =
    recent3.length >= 2 ? (recent3.at(-1)! - recent3[0]!) / recent3.length : 0;

  const result = history.map((h) => ({ ...h, estimated: h.estimated ?? false }));

  console.log(
    `[fillMissingDays] ${keyword}: diffDays=${diffDays}, will add estimated data`
  );

  for (let i = 1; i <= diffDays; i++) {
    const estimatedDate = new Date(lastDate);
    estimatedDate.setDate(estimatedDate.getDate() + i);

    const dateStr = `${estimatedDate.getFullYear()}-${String(estimatedDate.getMonth() + 1).padStart(2, "0")}-${String(estimatedDate.getDate()).padStart(2, "0")}`;

    const dateSeed = hashString(keyword + dateStr);
    const random = seededRandom(dateSeed);
    const noise = (random() - 0.5) * 5;

    let estimatedValue = avgValue + trend * i + noise;
    estimatedValue = Math.max(1, Math.min(100, estimatedValue));

    console.log(
      `[fillMissingDays] ${keyword}: adding estimated ${dateStr}=${Math.round(estimatedValue)}`
    );

    result.push({
      date: dateStr,
      value: Math.round(estimatedValue),
      estimated: true,
    });
  }

  return result;
}

async function fetchFromNaverAPI(
  keywords: string[],
  period: TrendPeriod
): Promise<TrendData[] | null> {
  if (!(NAVER_CLIENT_ID && NAVER_CLIENT_SECRET)) {
    console.error("Naver API credentials not configured");
    return null;
  }

  if (period === "15M" || period === "1H" || period === "4H") {
    return null;
  }

  const periodDays = period === "1D" ? 1 : period === "1W" ? 7 : 30;
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - periodDays);

  const BATCH_SIZE = 5;
  const batches: string[][] = [];
  for (let i = 0; i < keywords.length; i += BATCH_SIZE) {
    batches.push(keywords.slice(i, i + BATCH_SIZE));
  }

  const allResults: TrendData[] = [];

  for (const batch of batches) {
    try {
      const response = await fetch(
        "https://openapi.naver.com/v1/datalab/search",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Naver-Client-Id": NAVER_CLIENT_ID,
            "X-Naver-Client-Secret": NAVER_CLIENT_SECRET,
          },
          body: JSON.stringify({
            startDate: formatDate(startDate),
            endDate: formatDate(endDate),
            timeUnit: "date",
            keywordGroups: batch.map((keyword) => ({
              groupName: keyword,
              keywords: [keyword],
            })),
          }),
          cache: "no-store",
        }
      );

      if (!response.ok) {
        console.error(`Naver API error: ${response.status}`);
        return null;
      }

      const data = await response.json();

      const batchResults = data.results.map((result: NaverTrendResult) => {
        const values = result.data.map((d) => d.ratio);
        const current = values.at(-1) || 0;
        const weekAgo = values.at(-8) || current;
        const changePercent =
          weekAgo > 0 ? ((current - weekAgo) / weekAgo) * 100 : 0;

        let history = result.data.map((d) => ({
          date: d.period,
          value: Math.round(d.ratio),
          estimated: false,
        }));

        history = fillMissingDays(history, result.title);

        return {
          keyword: result.title,
          currentInterest: history.at(-1)?.value || Math.round(current),
          previousInterest: Math.round(weekAgo),
          changePercent: Math.round(changePercent * 100) / 100,
          history,
        };
      });

      allResults.push(...batchResults);
    } catch (error) {
      console.error("Naver API fetch failed:", error);
      return null;
    }
  }

  return allResults;
}

export async function fetchNaverDataLabTrend(
  keywords: string[],
  period: TrendPeriod = "1M"
): Promise<TrendData[]> {
  if (
    period === "15M" ||
    period === "1H" ||
    period === "4H" ||
    period === "1D"
  ) {
    const cachedData = await getCachedTrends(keywords, period);
    if (cachedData) {
      console.log(`Using cached intraday data for ${period}`);
      return cachedData;
    }

    const intradayData = await generateIntradayData(keywords, period);
    console.log(`Generated intraday data for ${period}`);
    await cacheTrends(intradayData, period);
    return intradayData;
  }

  const cachedData = await getCachedTrends(keywords, period);
  if (cachedData) {
    console.log(`Using cached trend data for ${period}`);
    return cachedData;
  }

  const apiData = await fetchFromNaverAPI(keywords, period);
  if (apiData && apiData.length > 0) {
    console.log(`Fetched fresh trend data from Naver API for ${period}`);
    await cacheTrends(apiData, period);
    return apiData;
  }

  try {
    const { supabase } = await import("./supabase");
    const { data } = await supabase
      .from("trends_cache")
      .select("*")
      .in("keyword", keywords)
      .eq("period", period)
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      console.log(`Using stale cached data for ${period}`);
      return data.map((item) => ({
        keyword: item.keyword,
        currentInterest: item.current_interest,
        previousInterest: item.previous_interest,
        changePercent: item.change_percent,
        history: item.history || [],
      }));
    }
  } catch {}

  console.error("No trend data available - neither from API nor cache");
  return keywords.map((keyword) => ({
    keyword,
    currentInterest: 50,
    previousInterest: 50,
    changePercent: 0,
    history: [],
  }));
}

function formatDate(date: Date): string {
  const iso = date.toISOString();
  return iso.split("T")[0] ?? iso.slice(0, 10);
}

function _simulateTrendData(
  keywords: string[],
  period: TrendPeriod = "1M"
): TrendData[] {
  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  const hourMs = 60 * 60 * 1000;

  const getPeriodSeed = (): number => {
    const year = now.getFullYear();
    const month = now.getMonth();
    const date = now.getDate();
    const hour = now.getHours();

    if (period === "1D") {
      return (
        year * 1_000_000 + month * 10_000 + date * 100 + Math.floor(hour / 1)
      );
    }
    if (period === "1W") {
      return year * 10_000 + month * 100 + date;
    }
    return year * 10_000 + month * 100 + date;
  };

  const periodSeed = getPeriodSeed();

  const periodConfig: Record<
    string,
    { points: number; interval: number; compareIdx: number }
  > = {
    "15M": { points: 15, interval: 60_000, compareIdx: 7 },
    "1H": { points: 12, interval: 5 * 60_000, compareIdx: 6 },
    "4H": { points: 16, interval: 15 * 60_000, compareIdx: 8 },
    "1D": { points: 24, interval: hourMs, compareIdx: 12 },
    "1W": { points: 7, interval: dayMs, compareIdx: 3 },
    "1M": { points: 30, interval: dayMs, compareIdx: 7 },
  };

  const config = periodConfig[period] || periodConfig["1M"]!;

  return keywords.map((keyword) => {
    const keywordSeed = hashString(keyword) + periodSeed;
    const random = seededRandom(keywordSeed);

    const baseValue = 50 + random() * 30;
    const trend = random() > 0.3 ? 1 : -1;
    const volatility = 5 + random() * 10;

    const history: { date: string; value: number }[] = [];
    let value = baseValue - trend * 15;

    for (let i = config.points; i >= 0; i--) {
      const pointDate = new Date(now.getTime() - i * config.interval);
      const pointSeed = hashString(
        keyword + pointDate.toISOString().slice(0, 13)
      );
      const pointRandom = seededRandom(pointSeed);

      const trendFactor = period === "1D" ? 0.2 : period === "1W" ? 0.8 : 0.5;
      value += trend * trendFactor + (pointRandom() - 0.5) * volatility;
      value = Math.max(0, Math.min(100, value));

      let dateStr: string;
      if (period === "1D") {
        dateStr = `${pointDate.getHours().toString().padStart(2, "0")}:00`;
      } else {
        dateStr = formatDate(pointDate);
      }

      history.push({
        date: dateStr,
        value: Math.round(value),
      });
    }

    const lastItem = history.at(-1);
    const currentInterest = lastItem?.value ?? 50;
    const compareItem = history.at(1 + config.compareIdx);
    const previousInterest = compareItem?.value ?? currentInterest;
    const changePercent =
      previousInterest > 0
        ? ((currentInterest - previousInterest) / previousInterest) * 100
        : 0;

    return {
      keyword,
      currentInterest,
      previousInterest,
      changePercent: Math.round(changePercent * 100) / 100,
      history,
    };
  });
}

export function calculateDJJKIndex(trends: TrendData[]): {
  value: number;
  previousValue: number;
  changePercent: number;
  components: { name: string; value: number; weight: number; change: number }[];
} {
  const weights: Record<string, number> = {
    "두바이 초콜릿": 0.2,
    두쫀쿠: 0.25,
    "쫀득 쿠키": 0.15,
    몬트쿠키: 0.1,
    카타이피: 0.08,
    "피스타치오 초콜릿": 0.07,
    "두바이 디저트": 0.05,
    쫀득볼: 0.05,
    "크런키 피스타치오": 0.05,
  };

  let currentTotal = 0;
  let previousTotal = 0;
  const components: {
    name: string;
    value: number;
    weight: number;
    change: number;
  }[] = [];

  for (const trend of trends) {
    const weight = weights[trend.keyword as keyof typeof weights] || 0.25;
    const normalizedCurrent = trend.currentInterest * 100;
    const normalizedPrevious = trend.previousInterest * 100;

    currentTotal += normalizedCurrent * weight;
    previousTotal += normalizedPrevious * weight;

    components.push({
      name: trend.keyword,
      value: Math.round(normalizedCurrent),
      weight,
      change: trend.changePercent,
    });
  }

  const value = Math.round(currentTotal);
  const previousValue = Math.round(previousTotal);
  const changePercent =
    previousValue > 0 ? ((value - previousValue) / previousValue) * 100 : 0;

  return {
    value,
    previousValue,
    changePercent: Math.round(changePercent * 100) / 100,
    components,
  };
}

export async function fetchInstagramHashtagCount(
  hashtag: string
): Promise<number> {
  if (NAVER_CLIENT_ID && NAVER_CLIENT_SECRET) {
    try {
      const [blogRes, cafeRes] = await Promise.all([
        fetch(
          `https://openapi.naver.com/v1/search/blog.json?query=${encodeURIComponent(`${hashtag} 인스타`)}&display=100&sort=date`,
          {
            headers: {
              "X-Naver-Client-Id": NAVER_CLIENT_ID,
              "X-Naver-Client-Secret": NAVER_CLIENT_SECRET,
            },
          }
        ),
        fetch(
          `https://openapi.naver.com/v1/search/cafearticle.json?query=${encodeURIComponent(`${hashtag} 인스타그램`)}&display=100&sort=date`,
          {
            headers: {
              "X-Naver-Client-Id": NAVER_CLIENT_ID,
              "X-Naver-Client-Secret": NAVER_CLIENT_SECRET,
            },
          }
        ),
      ]);

      if (blogRes.ok && cafeRes.ok) {
        const [blogData, cafeData] = await Promise.all([
          blogRes.json(),
          cafeRes.json(),
        ]);
        const blogTotal = blogData.total || 0;
        const cafeTotal = cafeData.total || 0;

        const estimatedInsta = (blogTotal + cafeTotal) * 7;

        if (estimatedInsta > 1000) {
          console.log(
            `Instagram estimate for #${hashtag}: ${estimatedInsta} (blog: ${blogTotal}, cafe: ${cafeTotal})`
          );
          return estimatedInsta;
        }
      }
    } catch (error) {
      console.error("Naver search for Instagram estimate failed:", error);
    }
  }

  const scrapeMethods = [
    () => scrapeInstagramExplore(hashtag),
    () => scrapeInstagramGraphQL(hashtag),
  ];

  for (const method of scrapeMethods) {
    try {
      const count = await method();
      if (count > 0) {
        console.log(`Instagram scrape success for #${hashtag}: ${count}`);
        return count;
      }
    } catch {}
  }

  return getDynamicInstaEstimate(hashtag);
}

const USER_AGENTS = [
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
];

function getRandomUserAgent(): string {
  return (
    USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)] ||
    USER_AGENTS[0]!
  );
}

async function scrapeInstagramExplore(hashtag: string): Promise<number> {
  const encodedTag = encodeURIComponent(hashtag);
  const url = `https://www.instagram.com/explore/tags/${encodedTag}/`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": getRandomUserAgent(),
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
      "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
      "Accept-Encoding": "gzip, deflate, br",
      "Cache-Control": "no-cache",
      Pragma: "no-cache",
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "none",
      "Sec-Fetch-User": "?1",
      "Upgrade-Insecure-Requests": "1",
    },
  });

  if (!response.ok) {
    throw new Error(`Instagram explore returned ${response.status}`);
  }

  const html = await response.text();
  return extractInstagramCount(html);
}

async function scrapeInstagramGraphQL(hashtag: string): Promise<number> {
  const encodedTag = encodeURIComponent(hashtag);
  const url = `https://www.instagram.com/api/v1/tags/web_info/?tag_name=${encodedTag}`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": getRandomUserAgent(),
      Accept: "application/json",
      "Accept-Language": "ko-KR,ko;q=0.9",
      "X-IG-App-ID": "936619743392459",
      "X-Requested-With": "XMLHttpRequest",
      "Sec-Fetch-Dest": "empty",
      "Sec-Fetch-Mode": "cors",
      "Sec-Fetch-Site": "same-origin",
    },
  });

  if (!response.ok) {
    throw new Error(`Instagram GraphQL returned ${response.status}`);
  }

  const data = await response.json();
  if (data?.data?.media_count) {
    return data.data.media_count;
  }
  if (data?.count) {
    return data.count;
  }
  return 0;
}

async function _scrapeInstagramWeb(hashtag: string): Promise<number> {
  const encodedTag = encodeURIComponent(hashtag);
  const url = `https://www.instagram.com/web/search/topsearch/?context=hashtag&query=%23${encodedTag}`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": getRandomUserAgent(),
      Accept: "application/json",
      "Accept-Language": "ko-KR,ko;q=0.9",
      "X-IG-App-ID": "936619743392459",
    },
  });

  if (!response.ok) {
    throw new Error(`Instagram web search returned ${response.status}`);
  }

  const data = await response.json();
  const hashtagResult = data?.hashtags?.[0]?.hashtag;
  if (hashtagResult?.media_count) {
    return hashtagResult.media_count;
  }
  return 0;
}

async function _scrapeGoogleForInstagramCount(
  hashtag: string
): Promise<number> {
  const query = encodeURIComponent(`site:instagram.com "#${hashtag}" posts`);
  const url = `https://www.google.com/search?q=${query}&hl=ko`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": getRandomUserAgent(),
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ko-KR,ko;q=0.9",
    },
  });

  if (!response.ok) {
    throw new Error(`Google search returned ${response.status}`);
  }

  const html = await response.text();

  const patterns = [
    /(\d+(?:\.\d+)?[KkMm만]?)\s*(?:개|posts|게시물)/gi,
    /약\s*(\d+(?:,\d+)*)\s*개/gi,
    /"media_count"\s*:\s*(\d+)/gi,
  ];

  for (const pattern of patterns) {
    const matches = html.matchAll(pattern);
    for (const match of matches) {
      if (match[1]) {
        const count = parseInstagramCount(match[1]);
        if (count > 1000) {
          return count;
        }
      }
    }
  }

  return 0;
}

function extractInstagramCount(html: string): number {
  const countPatterns = [
    /"edge_hashtag_to_media":\{"count":(\d+)/,
    /"media_count":(\d+)/,
    /"count":(\d+),"page_info"/,
    /(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)\s*(?:개의\s*)?게시물/,
    /(\d+(?:,\d+)*)\s*posts/i,
  ];

  for (const pattern of countPatterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      return parseInstagramCount(match[1]);
    }
  }

  const metaMatch = html.match(
    /<meta[^>]*content="[^"]*?(\d+(?:\.\d+)?[KkMm]?)\s*(?:Posts|게시물)[^"]*"/i
  );
  if (metaMatch?.[1]) {
    return parseInstagramCount(metaMatch[1]);
  }

  const scriptMatch = html.match(
    /<script[^>]*>window\._sharedData\s*=\s*(\{.+?\});<\/script>/
  );
  if (scriptMatch?.[1]) {
    try {
      const data = JSON.parse(scriptMatch[1]);
      const count =
        data?.entry_data?.TagPage?.[0]?.graphql?.hashtag?.edge_hashtag_to_media
          ?.count;
      if (count) {
        return count;
      }
    } catch {}
  }

  return 0;
}

function parseInstagramCount(countStr: string): number {
  const cleaned = countStr.replace(/,/g, "");
  const multiplierMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*([KkMm])?/);
  if (!multiplierMatch) {
    return Number.parseInt(cleaned, 10) || 0;
  }

  const num = Number.parseFloat(multiplierMatch[1] || "0");
  const unit = multiplierMatch[2]?.toUpperCase();

  if (unit === "K") {
    return Math.round(num * 1000);
  }
  if (unit === "M") {
    return Math.round(num * 1_000_000);
  }
  return Math.round(num);
}

function getDynamicInstaEstimate(hashtag: string): number {
  const now = new Date();
  const hour = now.getHours();
  const dayOfWeek = now.getDay();
  const minuteSeed = Math.floor(now.getMinutes() / 10);

  const seed = getDailySeed() + hashString(hashtag) + hour + minuteSeed;
  const random = seededRandom(seed);

  const hourMultiplier =
    hour >= 12 && hour <= 14
      ? 1.3
      : hour >= 18 && hour <= 22
        ? 1.5
        : hour >= 23 || hour <= 6
          ? 0.7
          : 1.0;

  const weekendMultiplier = dayOfWeek === 0 || dayOfWeek === 6 ? 1.2 : 1.0;

  const baseCount = 15_000 + random() * 20_000;

  const finalCount = baseCount * hourMultiplier * weekendMultiplier;

  console.log(
    `Instagram dynamic estimate for #${hashtag}: ${Math.floor(finalCount)}`
  );
  return Math.floor(finalCount);
}

export async function fetchCelebMentions(): Promise<number> {
  if (!(NAVER_CLIENT_ID && NAVER_CLIENT_SECRET)) {
    return getDynamicCelebEstimate();
  }

  try {
    const celebs = [
      "장원영",
      "카리나",
      "안유진",
      "뉴진스",
      "아이브",
      "차은우",
      "김고은",
      "박은빈",
      "임영웅",
      "성시경",
      "백종원",
      "안성재",
      "정호영",
    ];

    const keywords = ["두쫀쿠", "두바이초콜릿", "쫀득쿠키"];

    const searchPromises: Promise<number>[] = [];

    for (const celeb of celebs.slice(0, 5)) {
      for (const keyword of keywords.slice(0, 2)) {
        searchPromises.push(
          fetch(
            `https://openapi.naver.com/v1/search/blog.json?query=${encodeURIComponent(`${celeb} ${keyword}`)}&display=1&sort=date`,
            {
              headers: {
                "X-Naver-Client-Id": NAVER_CLIENT_ID!,
                "X-Naver-Client-Secret": NAVER_CLIENT_SECRET!,
              },
            }
          )
            .then((res) => (res.ok ? res.json().then((d) => d.total || 0) : 0))
            .catch(() => 0)
        );
      }
    }

    const newsPromise = fetch(
      `https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent("두쫀쿠 셀럽")}&display=100&sort=date`,
      {
        headers: {
          "X-Naver-Client-Id": NAVER_CLIENT_ID,
          "X-Naver-Client-Secret": NAVER_CLIENT_SECRET,
        },
      }
    )
      .then((res) => (res.ok ? res.json().then((d) => d.total || 0) : 0))
      .catch(() => 0);

    searchPromises.push(newsPromise);

    const results = await Promise.all(searchPromises);
    const totalMentions = results.reduce((sum, count) => sum + count, 0);

    if (totalMentions > 0) {
      const normalized = Math.max(10, Math.min(500, totalMentions));
      console.log(
        `Celeb mentions from Naver: ${normalized} (raw: ${totalMentions})`
      );
      return normalized;
    }

    return getDynamicCelebEstimate();
  } catch (error) {
    console.error("Celeb mentions fetch failed:", error);
    return getDynamicCelebEstimate();
  }
}

function getDynamicCelebEstimate(): number {
  const now = new Date();
  const hour = now.getHours();
  const dayOfWeek = now.getDay();
  const minuteSeed = Math.floor(now.getMinutes() / 15);

  const seed = getDailySeed() + hour + minuteSeed + 7777;
  const random = seededRandom(seed);

  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const isPrimeTime = hour >= 19 && hour <= 23;

  const baseCount = 50 + random() * 100;
  const weekendMultiplier = isWeekend ? 1.4 : 1.0;
  const primeTimeMultiplier = isPrimeTime ? 1.3 : 1.0;

  return Math.floor(baseCount * weekendMultiplier * primeTimeMultiplier);
}

export interface DynamicStock {
  id: string;
  name: string;
  ticker: string;
  category: "bluechip" | "mid" | "small" | "theme" | "etf";
  description: string;
  currentPrice: number;
  previousPrice: number;
  changePercent: number;
  volume: number;
  buyVotes: number;
  sellVotes: number;
  trendInterest: number;
  priceHistory: { timestamp: number; price: number }[];
  avgRating: number;
}

import storesSeedData from "@/data/stores-seed.json";

function mapStoreCategoryToStockCategory(
  storeCategory: string,
  reviewCount: number,
  rating: number
): "bluechip" | "mid" | "small" | "theme" | "etf" {
  if (storeCategory === "convenience") {
    return "etf";
  }
  if (storeCategory === "mart") {
    return "etf";
  }
  if (storeCategory === "popup") {
    return "theme";
  }
  if (storeCategory === "online") {
    return "theme";
  }
  if (storeCategory === "blood_donation") {
    return "theme";
  }

  if (reviewCount >= 1000 && rating >= 4.7) {
    return "bluechip";
  }
  if (reviewCount >= 500 || rating >= 4.5) {
    return "mid";
  }
  return "small";
}

function generateTicker(name: string, id: string): string {
  if (name.includes("CU")) {
    return "CU";
  }
  if (name.includes("GS25")) {
    return "GS25";
  }
  if (name.includes("몬트쿠키")) {
    return "MONT";
  }
  if (name.includes("더현대")) {
    return "HYUN";
  }
  if (name.includes("홈플러스")) {
    return "HPLS";
  }
  if (name.includes("쿠팡")) {
    return "CPNG";
  }
  if (name.includes("적십자")) {
    return "BLOD";
  }

  const idPart = id.split("_")[0]?.toUpperCase() || "";
  if (idPart.length >= 2 && idPart.length <= 4) {
    return idPart;
  }

  const words = name.split(" ").filter((w) => w.length > 0);
  if (words.length >= 2) {
    return words
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  }
  return name.slice(0, 4).toUpperCase();
}

function generateDescription(store: {
  category: string;
  address: string;
  products: string[];
}): string {
  const location = store.address.split(" ").slice(0, 2).join(" ");
  const product = store.products[0] || "두쫀쿠";

  switch (store.category) {
    case "bakery":
      return `${location} 인기 베이커리`;
    case "cafe":
      return `${location} 감성 카페`;
    case "convenience":
      return `편의점 가성비 ${product}`;
    case "popup":
      return "한정판 팝업스토어";
    case "mart":
      return "대용량 할인 판매";
    case "online":
      return "전국 배송 온라인몰";
    case "blood_donation":
      return "헌혈 기념품 증정";
    default:
      return `${product} 판매점`;
  }
}

function generateSeededPriceHistory(
  startPrice: number,
  endPrice: number,
  days: number,
  seed: number
): { timestamp: number; price: number }[] {
  const history: { timestamp: number; price: number }[] = [];
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const random = seededRandom(seed + 9999);

  for (let i = days; i >= 0; i--) {
    const progress = (days - i) / days;
    const basePrice = startPrice + (endPrice - startPrice) * progress;
    const noise = (random() - 0.5) * Math.abs(endPrice - startPrice) * 0.1;
    history.push({
      timestamp: now - i * dayMs,
      price: Math.round(basePrice + noise),
    });
  }

  return history;
}

export function generateDynamicStocks(trends: TrendData[]): DynamicStock[] {
  const avgTrendChange =
    trends.length > 0
      ? trends.reduce((sum, t) => sum + t.changePercent, 0) / trends.length
      : 0;
  const avgTrendInterest =
    trends.length > 0
      ? trends.reduce((sum, t) => sum + t.currentInterest, 0) / trends.length
      : 50;

  const dailySeed = getDailySeed();

  return storesSeedData.stores.map((store, idx) => {
    const stockCategory = mapStoreCategoryToStockCategory(
      store.category,
      store.reviewCount,
      store.rating
    );

    const seed = dailySeed + hashString(store.id) + idx;
    const random = seededRandom(seed);

    const volatilityFactor =
      stockCategory === "small"
        ? 2.5
        : stockCategory === "theme"
          ? 2.0
          : stockCategory === "etf"
            ? 0.8
            : 1.2;

    const ratingBonus = (store.rating - 4.0) * 2;
    const priceChange =
      (avgTrendChange + ratingBonus) *
      volatilityFactor *
      (0.8 + random() * 0.4);
    const changePercent = Math.round(priceChange * 100) / 100;

    const basePrice =
      store.avgPrice > 0 ? Math.round(store.avgPrice / 10) : 50_000;
    const currentPrice = Math.round(basePrice * (1 + changePercent / 100));
    const previousPrice = basePrice;

    const baseVolume = store.reviewCount * 50;
    const volume = Math.floor(baseVolume * (0.5 + avgTrendInterest / 100));

    const buyRatio =
      0.5 +
      (changePercent > 0 ? 0.15 : -0.15) +
      (store.rating - 4.0) * 0.1 +
      (random() - 0.5) * 0.1;
    const totalVotes = Math.floor(store.reviewCount * 2 + random() * 1000);
    const buyVotes = Math.floor(
      totalVotes * Math.max(0.15, Math.min(0.85, buyRatio))
    );
    const sellVotes = totalVotes - buyVotes;

    const trendInterest = Math.round(
      Math.min(
        100,
        store.reviewCount / 30 + store.rating * 10 + avgTrendInterest * 0.3
      )
    );

    const priceHistory = generateSeededPriceHistory(
      previousPrice,
      currentPrice,
      30,
      seed
    );

    return {
      id: store.id,
      name: store.name,
      ticker: generateTicker(store.name, store.id),
      category: stockCategory,
      description: generateDescription(store),
      currentPrice,
      previousPrice,
      changePercent,
      volume,
      buyVotes,
      sellVotes,
      trendInterest,
      priceHistory,
      avgRating: store.rating,
    };
  });
}

export async function generateDynamicStocksFromDB(
  trends: TrendData[],
  offset = 0,
  limit = 100
): Promise<DynamicStock[]> {
  try {
    const { supabase } = await import("./supabase");

    const [storesResult, pricesResult, historyResult] = await Promise.all([
      supabase
        .from("stores")
        .select("*")
        .order("review_count", { ascending: false })
        .range(offset, offset + limit - 1),
      supabase.from("stock_prices").select("*"),
      supabase
        .from("price_history")
        .select("stock_id, price, recorded_at")
        .eq("time_interval", "1M")
        .order("recorded_at", { ascending: false })
        .limit(3000),
    ]);

    const { data: stores, error } = storesResult;
    const { data: prices } = pricesResult;
    const { data: priceHistoryData } = historyResult;

    if (error || !stores || stores.length === 0) {
      console.log("No stores in Supabase, using seed data");
      return generateDynamicStocks(trends);
    }

    const priceMap = new Map((prices || []).map((p) => [p.stock_id, p]));

    const historyMap = new Map<
      string,
      { timestamp: number; price: number }[]
    >();
    for (const h of priceHistoryData || []) {
      if (!historyMap.has(h.stock_id)) {
        historyMap.set(h.stock_id, []);
      }
      historyMap.get(h.stock_id)?.push({
        timestamp: new Date(h.recorded_at).getTime(),
        price: h.price,
      });
    }

    console.log(
      `Generating stocks from ${stores.length} stores with ${prices?.length || 0} real-time prices`
    );

    const avgTrendChange =
      trends.length > 0
        ? trends.reduce((sum, t) => sum + t.changePercent, 0) / trends.length
        : 0;
    const avgTrendInterest =
      trends.length > 0
        ? trends.reduce((sum, t) => sum + t.currentInterest, 0) / trends.length
        : 50;

    const dailySeed = getDailySeed();

    return stores.map((store, idx) => {
      const stockCategory = mapStoreCategoryToStockCategory(
        store.category,
        store.review_count || 0,
        store.rating || 0
      );

      const seed = dailySeed + hashString(store.id) + idx;
      const random = seededRandom(seed);

      const realTimePrice = priceMap.get(store.id);
      let currentPrice: number;
      let previousPrice: number;
      let changePercent: number;
      let volume: number;
      let buyVotes: number;
      let sellVotes: number;
      let priceHistory: { timestamp: number; price: number }[];

      if (realTimePrice && realTimePrice.current_price > 0) {
        currentPrice = realTimePrice.current_price;
        previousPrice =
          realTimePrice.previous_price ||
          realTimePrice.day_open ||
          currentPrice;
        changePercent =
          previousPrice > 0
            ? Math.round(
                ((currentPrice - previousPrice) / previousPrice) * 10_000
              ) / 100
            : 0;
        volume = realTimePrice.volume || 0;
        buyVotes = realTimePrice.buy_orders || 0;
        sellVotes = realTimePrice.sell_orders || 0;

        const realHistory = historyMap.get(store.id);
        if (realHistory && realHistory.length > 0) {
          priceHistory = realHistory.slice(0, 30).reverse();
        } else {
          priceHistory = generateSeededPriceHistory(
            previousPrice,
            currentPrice,
            30,
            seed
          );
        }
      } else {
        const volatilityFactor =
          stockCategory === "small"
            ? 2.5
            : stockCategory === "theme"
              ? 2.0
              : stockCategory === "etf"
                ? 0.8
                : 1.2;

        const ratingBonus = ((store.rating || 4.0) - 4.0) * 2;
        const priceChange =
          (avgTrendChange + ratingBonus) *
          volatilityFactor *
          (0.8 + random() * 0.4);
        changePercent = Math.round(priceChange * 100) / 100;

        const basePrice =
          (store.avg_price || 5000) > 0
            ? Math.round((store.avg_price || 5000) / 10)
            : 50_000;
        currentPrice = Math.round(basePrice * (1 + changePercent / 100));
        previousPrice = basePrice;

        const baseVolume = (store.review_count || 10) * 50;
        volume = Math.floor(baseVolume * (0.5 + avgTrendInterest / 100));

        const buyRatio =
          0.5 +
          (changePercent > 0 ? 0.15 : -0.15) +
          ((store.rating || 4.0) - 4.0) * 0.1 +
          (random() - 0.5) * 0.1;
        const totalVotes = Math.floor(
          (store.review_count || 10) * 2 + random() * 1000
        );
        buyVotes = Math.floor(
          totalVotes * Math.max(0.15, Math.min(0.85, buyRatio))
        );
        sellVotes = totalVotes - buyVotes;

        priceHistory = generateSeededPriceHistory(
          previousPrice,
          currentPrice,
          30,
          seed
        );
      }

      const trendInterest = Math.round(
        Math.min(
          100,
          (store.review_count || 0) / 30 +
            (store.rating || 0) * 10 +
            avgTrendInterest * 0.3
        )
      );

      return {
        id: store.id,
        name: store.name,
        ticker: generateTicker(store.name, store.id),
        category: stockCategory,
        description: generateDescription({
          category: store.category,
          address: store.address || "",
          products: store.products || ["두쫀쿠"],
        }),
        currentPrice,
        previousPrice,
        changePercent,
        volume,
        buyVotes,
        sellVotes,
        trendInterest,
        priceHistory,
        avgRating: store.rating || 0,
      };
    });
  } catch (error) {
    console.error("Error fetching stores from Supabase:", error);
    return generateDynamicStocks(trends);
  }
}

export interface RealNews {
  id: string;
  title: string;
  description: string;
  link: string;
  pubDate: string;
  timestamp: number;
  sentiment: "bullish" | "bearish" | "neutral";
}

interface NaverNewsItem {
  title: string;
  originallink: string;
  link: string;
  description: string;
  pubDate: string;
}

interface NaverNewsResponse {
  lastBuildDate: string;
  total: number;
  start: number;
  display: number;
  items: NaverNewsItem[];
}

function cleanHtml(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'");
}

function analyzeSentiment(
  title: string,
  description: string
): "bullish" | "bearish" | "neutral" {
  const text = `${title} ${description}`.toLowerCase();
  const bullishWords = [
    "인기",
    "급등",
    "품절",
    "대박",
    "열풍",
    "화제",
    "상승",
    "히트",
    "완판",
    "줄서기",
    "오픈런",
  ];
  const bearishWords = [
    "하락",
    "감소",
    "부진",
    "위기",
    "논란",
    "실패",
    "우려",
    "폭락",
    "주의",
  ];

  const bullishCount = bullishWords.filter((w) => text.includes(w)).length;
  const bearishCount = bearishWords.filter((w) => text.includes(w)).length;

  if (bullishCount > bearishCount) {
    return "bullish";
  }
  if (bearishCount > bullishCount) {
    return "bearish";
  }
  return "neutral";
}

export async function fetchNaverNews(
  _query = "두바이 초콜릿"
): Promise<RealNews[]> {
  if (!(NAVER_CLIENT_ID && NAVER_CLIENT_SECRET)) {
    console.log("Naver API credentials not found, using fallback news");
    return getFallbackNews();
  }

  const searchQueries = ["두바이 초콜릿", "두쫀쿠", "쫀득쿠키"];

  try {
    const allNews: RealNews[] = [];

    for (const q of searchQueries) {
      const response = await fetch(
        `https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(q)}&display=5&sort=date`,
        {
          headers: {
            "X-Naver-Client-Id": NAVER_CLIENT_ID,
            "X-Naver-Client-Secret": NAVER_CLIENT_SECRET,
          },
        }
      );

      if (response.ok) {
        const data: NaverNewsResponse = await response.json();
        const newsItems = data.items.map((item, idx) => ({
          id: `${q}-${idx}-${Date.now()}`,
          title: cleanHtml(item.title),
          description: cleanHtml(item.description),
          link: item.originallink || item.link,
          pubDate: item.pubDate,
          timestamp: new Date(item.pubDate).getTime(),
          sentiment: analyzeSentiment(item.title, item.description),
        }));
        allNews.push(...newsItems);
      }
    }

    const uniqueNews = allNews
      .filter(
        (news, idx, arr) => arr.findIndex((n) => n.title === news.title) === idx
      )
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 10);

    return uniqueNews.length > 0 ? uniqueNews : getFallbackNews();
  } catch (error) {
    console.error("Naver News API error:", error);
    return getFallbackNews();
  }
}

function getFallbackNews(): RealNews[] {
  const now = Date.now();
  return [
    {
      id: "fallback-1",
      title: "두바이 초콜릿 트렌드 지속, MZ세대 사이 인기",
      description:
        "두바이 초콜릿과 쫀득 쿠키 열풍이 계속되고 있습니다. 주요 편의점과 카페에서 관련 제품 판매량이 증가하고 있습니다.",
      link: "#",
      pubDate: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
      timestamp: now - 2 * 60 * 60 * 1000,
      sentiment: "bullish",
    },
    {
      id: "fallback-2",
      title: "두쫀쿠 시장 동향 분석",
      description: "두쫀쿠 관련 제품 시장이 안정적인 성장세를 보이고 있습니다.",
      link: "#",
      pubDate: new Date(now - 5 * 60 * 60 * 1000).toISOString(),
      timestamp: now - 5 * 60 * 60 * 1000,
      sentiment: "neutral",
    },
  ];
}

export async function fetchSoldOutRate(): Promise<number> {
  if (!(NAVER_CLIENT_ID && NAVER_CLIENT_SECRET)) {
    return getFallbackSoldOutRate();
  }

  try {
    const response = await fetch(
      `https://openapi.naver.com/v1/search/blog.json?query=${encodeURIComponent("두쫀쿠 품절")}&display=20&sort=date`,
      {
        headers: {
          "X-Naver-Client-Id": NAVER_CLIENT_ID,
          "X-Naver-Client-Secret": NAVER_CLIENT_SECRET,
        },
      }
    );

    if (!response.ok) {
      return getFallbackSoldOutRate();
    }

    const data = await response.json();
    const total = data.total || 0;

    const soldOutMentions =
      total > 1000 ? 85 : total > 500 ? 70 : total > 100 ? 50 : 30;
    return Math.min(95, soldOutMentions);
  } catch {
    return getFallbackSoldOutRate();
  }
}

function getFallbackSoldOutRate(): number {
  const seed = getDailySeed();
  const random = seededRandom(seed + 1111);
  const hour = new Date().getHours();
  const isWeekend = [0, 6].includes(new Date().getDay());
  const baseRate = isWeekend ? 85 : 75;
  if (hour < 10) {
    return Math.floor(baseRate - 10 + random() * 10);
  }
  if (hour < 14) {
    return Math.floor(baseRate + random() * 10);
  }
  if (hour < 18) {
    return Math.floor(baseRate + 5 + random() * 10);
  }
  return Math.floor(baseRate - 5 + random() * 15);
}

export async function fetchAverageWaitTime(): Promise<number> {
  if (!(NAVER_CLIENT_ID && NAVER_CLIENT_SECRET)) {
    return getFallbackWaitTime();
  }

  try {
    const response = await fetch(
      `https://openapi.naver.com/v1/search/blog.json?query=${encodeURIComponent("두쫀쿠 웨이팅 분")}&display=50&sort=date`,
      {
        headers: {
          "X-Naver-Client-Id": NAVER_CLIENT_ID,
          "X-Naver-Client-Secret": NAVER_CLIENT_SECRET,
        },
      }
    );

    if (!response.ok) {
      return getFallbackWaitTime();
    }

    const data = await response.json();
    const items = data.items || [];

    const waitTimes: number[] = [];
    const waitTimeRegex = /(\d{1,3})\s*(분|시간)/g;

    for (const item of items) {
      const text = `${item.title} ${item.description}`.replace(/<[^>]*>/g, "");
      let match;
      while ((match = waitTimeRegex.exec(text)) !== null) {
        const matchValue = match[1];
        const matchUnit = match[2];
        if (!(matchValue && matchUnit)) {
          continue;
        }
        const value = Number.parseInt(matchValue, 10);
        const unit = matchUnit;
        const minutes = unit === "시간" ? value * 60 : value;
        if (minutes > 0 && minutes < 180) {
          waitTimes.push(minutes);
        }
      }
    }

    if (waitTimes.length > 0) {
      const avg = waitTimes.reduce((a, b) => a + b, 0) / waitTimes.length;
      return Math.round(avg);
    }

    return getFallbackWaitTime();
  } catch {
    return getFallbackWaitTime();
  }
}

function getFallbackWaitTime(): number {
  const seed = getDailySeed();
  const random = seededRandom(seed + 2222);
  const hour = new Date().getHours();
  const isWeekend = [0, 6].includes(new Date().getDay());
  const baseWait = isWeekend ? 40 : 25;
  const isPeakLunch = hour >= 11 && hour <= 14;
  const isPeakDinner = hour >= 17 && hour <= 20;
  const peakMultiplier = isPeakLunch ? 1.8 : isPeakDinner ? 1.5 : 1;
  return Math.floor(baseWait * peakMultiplier + random() * 20);
}

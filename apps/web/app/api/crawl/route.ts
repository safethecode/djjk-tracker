import { NextRequest, NextResponse } from 'next/server';
import {
  runFullCrawl,
  crawlSeoul,
  crawlConvenienceStores,
  getStoreCount,
  getStoreCounts,
} from '@/lib/crawler';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

function verifyCrawlSecret(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  const crawlSecret = process.env.CRAWL_SECRET || process.env.CRON_SECRET;

  if (authHeader === `Bearer ${crawlSecret}`) {
    return true;
  }

  if (process.env.NODE_ENV === 'development') {
    return true;
  }

  return false;
}

export async function POST(request: NextRequest) {
  if (!verifyCrawlSecret(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const crawlType = body.type || 'full';

  try {
    let result;

    switch (crawlType) {
      case 'seoul':
        result = await crawlSeoul();
        break;
      case 'convenience':
        result = await crawlConvenienceStores();
        break;
      case 'full':
      default:
        result = await runFullCrawl();
        break;
    }

    const totalStores = await getStoreCount();
    const categoryCounts = await getStoreCounts();

    return NextResponse.json({
      success: true,
      data: {
        crawlType,
        ...result,
        currentTotal: totalStores,
        byCategory: categoryCounts,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Crawl API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Crawl failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const totalStores = await getStoreCount();
    const categoryCounts = await getStoreCounts();

    return NextResponse.json({
      success: true,
      data: {
        totalStores,
        byCategory: categoryCounts,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Crawl status API error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get status' },
      { status: 500 }
    );
  }
}

import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const flagLevelRank = {
  Critical: 3,
  Caution: 2,
  Info: 1,
} as const;

type FlagLevel = keyof typeof flagLevelRank;
type BriefGroup = FlagLevel | 'No flags';

type BriefFlag = {
  name: string;
  level: FlagLevel;
};

type BriefCard = {
  symbol: string;
  name: string;
  status: 'ready' | 'insufficient-history' | 'no-data';
  message: string;
  flags: BriefFlag[];
  dayChangePercent: number | null;
  close: number | null;
  volumeRatio: number | null;
  previousHigh: number | null;
  previousLow: number | null;
  group: BriefGroup;
};

type BriefMarketRecord = {
  date: Date;
  closePrice: number;
  volume: number;
};

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function highestLevel(flags: readonly BriefFlag[]): BriefGroup {
  return flags.reduce<BriefGroup>(
    (highest, flag) =>
      flagLevelRank[flag.level] > (highest === 'No flags' ? 0 : flagLevelRank[highest])
        ? flag.level
        : highest,
    'No flags',
  );
}

function groupRank(group: BriefGroup): number {
  return group === 'No flags' ? 0 : flagLevelRank[group];
}

@Injectable()
export class BriefService {
  constructor(private readonly prisma: PrismaService) {}

  async findByDate(requestedDate?: string, watchlistId?: number) {
    if (watchlistId !== undefined) {
      const watchlist = await this.prisma.watchlist.findUnique({
        where: { id: watchlistId },
        select: { id: true },
      });
      if (!watchlist) {
        throw new NotFoundException(`Watchlist ${watchlistId} was not found.`);
      }
    }

    let date = requestedDate;
    if (date === undefined) {
      const latest = await this.prisma.dailyMarketData.findFirst({
        where: {
          isActive: true,
          instrument: {
            isActive: true,
            watchlists: {
              some: watchlistId === undefined ? {} : { watchlistId },
            },
          },
        },
        orderBy: { date: 'desc' },
        select: { date: true },
      });
      if (!latest && watchlistId !== undefined) {
        const latestAvailable = await this.prisma.dailyMarketData.findFirst({
          where: { isActive: true, instrument: { isActive: true } },
          orderBy: { date: 'desc' },
          select: { date: true },
        });
        date = latestAvailable?.date.toISOString().slice(0, 10);
      } else {
        date = latest?.date.toISOString().slice(0, 10);
      }
      if (!date) {
        throw new NotFoundException('No market data is available.');
      }
    }

    if (!isValidDate(date)) {
      throw new BadRequestException('date must be a valid YYYY-MM-DD date');
    }

    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);

    const instruments = await this.prisma.instrument.findMany({
      where: {
        isActive: true,
        watchlists: {
          some: watchlistId === undefined ? {} : { watchlistId },
        },
      },
      select: {
        id: true,
        name: true,
        symbol: true,
        dailyMarketData: {
          where: {
            isActive: true,
            date: { lt: end },
          },
          orderBy: { date: 'desc' },
          take: 21,
          select: {
            date: true,
            closePrice: true,
            volume: true,
          },
        },
      },
    });

    const currencyFormatter = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    const cards = instruments.map<BriefCard>((instrument) => {
      const records = instrument.dailyMarketData as BriefMarketRecord[];
      const briefDay = records[0];
      if (!briefDay || briefDay.date < start || briefDay.date >= end) {
        return {
          symbol: instrument.symbol,
          name: instrument.name,
          status: 'no-data',
          message: `${instrument.symbol} has no data for ${date}. No flags are shown.`,
          flags: [],
          dayChangePercent: null,
          close: null,
          volumeRatio: null,
          previousHigh: null,
          previousLow: null,
          group: 'No flags',
        };
      }

      if (records.length < 21) {
        return {
          symbol: instrument.symbol,
          name: instrument.name,
          status: 'insufficient-history',
          message: `${instrument.symbol} does not have 21 trading days of data through ${date}. No flags are shown.`,
          flags: [],
          dayChangePercent: null,
          close: null,
          volumeRatio: null,
          previousHigh: null,
          previousLow: null,
          group: 'No flags',
        };
      }

      const previous20 = records.slice(1, 21);
      const previousClose = previous20[0].closePrice;
      const dayChangePercent =
        ((briefDay.closePrice - previousClose) / previousClose) * 100;
      const averageVolume =
        previous20.reduce((total, record) => total + record.volume, 0) / 20;
      const volumeRatio =
        averageVolume > 0 ? briefDay.volume / averageVolume : null;
      const previousHigh = Math.max(
        ...previous20.map((record) => record.closePrice),
      );
      const previousLow = Math.min(
        ...previous20.map((record) => record.closePrice),
      );

      const flags: BriefFlag[] = [];
      if (Math.abs(dayChangePercent) >= 5) {
        flags.push({ name: 'Large move', level: 'Critical' });
      } else if (Math.abs(dayChangePercent) >= 2) {
        flags.push({ name: 'Notable move', level: 'Caution' });
      }
      if (volumeRatio !== null && volumeRatio >= 2) {
        flags.push({ name: 'Volume spike', level: 'Caution' });
      }
      if (briefDay.closePrice > previousHigh) {
        flags.push({ name: 'New 20-day high', level: 'Info' });
      }
      if (briefDay.closePrice < previousLow) {
        flags.push({ name: 'New 20-day low', level: 'Info' });
      }

      const movement =
        dayChangePercent > 0
          ? `up ${Math.abs(dayChangePercent).toFixed(2)}%`
          : dayChangePercent < 0
            ? `down ${Math.abs(dayChangePercent).toFixed(2)}%`
            : 'unchanged at 0.00%';
      const volumeText =
        volumeRatio === null
          ? ''
          : `, on ${volumeRatio.toFixed(1)} times its 20-day average volume`;

      return {
        symbol: instrument.symbol,
        name: instrument.name,
        status: 'ready',
        close: briefDay.closePrice,
        dayChangePercent,
        volumeRatio,
        previousHigh,
        previousLow,
        flags,
        message: `${instrument.symbol} closed at ${currencyFormatter.format(briefDay.closePrice)}, ${movement}${volumeText}.`,
        group: highestLevel(flags),
      };
    });

    if (cards.length === 0 && watchlistId === undefined) {
      throw new NotFoundException(`No market data found for ${date}`);
    }

    cards.sort((left, right) => {
      const groupDifference = groupRank(right.group) - groupRank(left.group);
      if (groupDifference !== 0) return groupDifference;
      return (
        Math.abs(right.dayChangePercent ?? 0) -
          Math.abs(left.dayChangePercent ?? 0) ||
        left.symbol.localeCompare(right.symbol)
      );
    });

    const summary = cards.reduce(
      (counts, card) => {
        counts.stockCount += 1;
        for (const flag of card.flags) {
          if (flag.level === 'Critical') counts.critical += 1;
          if (flag.level === 'Caution') counts.caution += 1;
          if (flag.level === 'Info') counts.info += 1;
        }
        return counts;
      },
      { stockCount: 0, critical: 0, caution: 0, info: 0 },
    );

    return {
      date,
      dateAvailable: cards.some((card) => card.status !== 'no-data'),
      cards,
      summary,
    };
  }
}

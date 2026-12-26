import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { BriefService } from './brief.service';

const date = '2025-03-08';
const briefDate = new Date(`${date}T00:00:00.000Z`);

function makeMarketData(previousCount = 20) {
  const previous = Array.from({ length: previousCount }, (_, index) => ({
    date: new Date(briefDate.getTime() - (index + 1) * 86_400_000),
    closePrice:
      index === 0 ? 100 : index === 1 ? 110 : index === 2 ? 90 : 100,
    volume: 100,
  }));
  return [
    { date: briefDate, closePrice: 105, volume: 200 },
    ...previous,
  ];
}

describe('BriefService', () => {
  let service: BriefService;
  const prisma = {
    watchlist: { findUnique: jest.fn() },
    dailyMarketData: { findFirst: jest.fn() },
    instrument: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.watchlist.findUnique.mockResolvedValue({ id: 1 });
    prisma.instrument.findMany.mockResolvedValue([
      {
        id: 1,
        name: 'Test Instrument',
        symbol: 'TEST',
        dailyMarketData: makeMarketData(),
      },
    ]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BriefService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<BriefService>(BriefService);
  });

  it('calculates the 20-day facts and returns deterministically ordered flags', async () => {
    const result = await service.findByDate(date, 1);

    expect(result).toMatchObject({
      date,
      dateAvailable: true,
      summary: { stockCount: 1, critical: 1, caution: 1, info: 0 },
      cards: [
        {
          symbol: 'TEST',
          status: 'ready',
          close: 105,
          dayChangePercent: 5,
          volumeRatio: 2,
          previousHigh: 110,
          previousLow: 90,
          group: 'Critical',
          flags: [
            { name: 'Large move', level: 'Critical' },
            { name: 'Volume spike', level: 'Caution' },
          ],
          message:
            'TEST closed at ₹105.00, up 5.00%, on 2.0 times its 20-day average volume.',
        },
      ],
    });
    expect(prisma.instrument.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          isActive: true,
          watchlists: { some: { watchlistId: 1 } },
        },
      }),
    );
  });

  it('marks instruments without a row on the requested date as no-data', async () => {
    prisma.instrument.findMany.mockResolvedValue([
      {
        id: 1,
        name: 'Test Instrument',
        symbol: 'TEST',
        dailyMarketData: [],
      },
    ]);

    const result = await service.findByDate(date, 1);

    expect(result.dateAvailable).toBe(false);
    expect(result.cards[0]).toMatchObject({
      status: 'no-data',
      message: `TEST has no data for ${date}. No flags are shown.`,
      flags: [],
      group: 'No flags',
    });
  });

  it('uses the latest available date when one is not supplied', async () => {
    prisma.dailyMarketData.findFirst.mockResolvedValue({ date: briefDate });

    const result = await service.findByDate(undefined, 1);

    expect(result.date).toBe(date);
    expect(prisma.dailyMarketData.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ isActive: true }),
        orderBy: { date: 'desc' },
      }),
    );
  });

  it('rejects invalid date strings', async () => {
    await expect(service.findByDate('2025-02-30', 1)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.instrument.findMany).not.toHaveBeenCalled();
  });
});

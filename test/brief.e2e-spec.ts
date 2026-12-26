import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import request from 'supertest';
import { App } from 'supertest/types';
import { BriefModule } from './../src/brief/brief.module';
import { PrismaService } from './../src/prisma/prisma.service';

const date = '2025-03-08';
const briefDate = new Date(`${date}T00:00:00.000Z`);
const marketData = [
  { date: briefDate, closePrice: 105, volume: 200 },
  ...Array.from({ length: 20 }, (_, index) => ({
    date: new Date(briefDate.getTime() - (index + 1) * 86_400_000),
    closePrice: index === 0 ? 100 : index === 1 ? 110 : index === 2 ? 90 : 100,
    volume: 100,
  })),
];

describe('Brief API (e2e)', () => {
  let app: INestApplication<App>;

  const prismaMock = {
    watchlist: {
      findUnique: jest.fn<(args: unknown) => Promise<{ id: number } | null>>(),
    },
    dailyMarketData: {
      findFirst: jest.fn<
        (args: unknown) => Promise<{ date: Date } | null>
      >(),
    },
    instrument: {
      findMany: jest.fn<
        (args: unknown) => Promise<
          {
            id: number;
            name: string;
            symbol: string;
            dailyMarketData: typeof marketData;
          }[]
        >
      >(),
    },
  };

  beforeEach(async () => {
    prismaMock.watchlist.findUnique.mockResolvedValue({ id: 1 });
    prismaMock.dailyMarketData.findFirst.mockResolvedValue({ date: briefDate });
    prismaMock.instrument.findMany.mockResolvedValue([
      {
        id: 1,
        name: 'Test Instrument',
        symbol: 'TEST',
        dailyMarketData: marketData,
      },
    ]);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [BriefModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  it('GET /brief returns calculated facts for the selected watchlist and date', async () => {
    const response = await request(app.getHttpServer())
      .get('/brief')
      .query({ date, watchlistId: 1 })
      .expect(200);

    expect(response.body).toMatchObject({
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
        },
      ],
    });
  });

  it('uses the latest available date when date is omitted', async () => {
    const response = await request(app.getHttpServer())
      .get('/brief')
      .query({ watchlistId: 1 })
      .expect(200);

    expect(response.body.date).toBe(date);
    expect(prismaMock.dailyMarketData.findFirst).toHaveBeenCalled();
  });

  it('returns 400 for an invalid date or watchlist ID', async () => {
    await request(app.getHttpServer())
      .get('/brief')
      .query({ date: '2025-02-30', watchlistId: 1 })
      .expect(400);

    await request(app.getHttpServer())
      .get('/brief')
      .query({ date, watchlistId: 'invalid' })
      .expect(400);
  });

  it('returns 404 for an unknown watchlist', async () => {
    prismaMock.watchlist.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/brief')
      .query({ date, watchlistId: 404 })
      .expect(404);
  });
});
